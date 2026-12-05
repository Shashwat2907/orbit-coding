import {NextResponse,type NextRequest} from 'next/server';
import {requestDatabase} from '@/lib/supabase/clients';
import {configuredOrigin,sameOriginWrite,workspaceUserAllowed} from '@/lib/auth/policy';
import {authProvider,passwordRecoveryAvailable} from '@/lib/auth/provider';
import {selfHostedPasswordForm} from '@/lib/auth/self-hosted-public';
import {selfHostedAuth} from '@/lib/auth/self-hosted-node';
export async function POST(request:NextRequest){
 if(authProvider(process.env)==='self-hosted')return selfHostedPasswordForm(request,process.env,selfHostedAuth);
 const origin=configuredOrigin(process.env.ORBIT_APP_ORIGIN);
 if(!sameOriginWrite(request,origin))return new Response('Request origin rejected.',{status:403});
 if(Number(request.headers.get('content-length'))>8192)return new Response('Form too large.',{status:413});
 const raw=await request.text();if(raw.length>8192)return new Response('Form too large.',{status:413});
 const form=new URLSearchParams(raw),password=form.get('password')||'';
 const response=NextResponse.redirect(new URL('/signin?status=changed',origin),303);response.headers.set('Cache-Control','private, no-store');
 const fail=(status:string)=>{response.headers.set('Location',new URL('/reset-password?status='+status,origin).href);return response;};
 if(!passwordRecoveryAvailable(process.env))return fail('closed');
 if(password.length<12||password.length>1024)return fail('weak');if(password!==form.get('confirm'))return fail('mismatch');
 try{
  const db=requestDatabase(process.env,{getAll:()=>request.cookies.getAll(),setAll(values,headers){for(const {name,value,options} of values)response.cookies.set(name,value,options);for(const [key,value] of Object.entries(headers))response.headers.set(key,value);}});
  const {data,error}=await db.auth.getUser();if(error||!data.user||!workspaceUserAllowed(data.user,process.env)){response.headers.set('Location',new URL('/forgot-password?status=expired',origin).href);return response;}
  const result=await db.auth.updateUser({password});if(result.error)return fail('unavailable');await db.auth.signOut({scope:'global'});return response;
 }catch{return fail('unavailable');}
}
