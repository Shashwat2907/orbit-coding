import {NextResponse,type NextRequest} from 'next/server';
import {requestDatabase} from '@/lib/supabase/clients';
import {supabaseConfig} from '@/lib/supabase/config';
import {configuredOrigin,publicSignupEnabled,sameOriginWrite,safeReturnPath} from '@/lib/auth/policy';
import {githubAuthAvailable} from '@/lib/auth/provider';
export async function POST(request:NextRequest){
 const origin=configuredOrigin(process.env.ORBIT_APP_ORIGIN);
 if(!sameOriginWrite(request,origin))return new Response('Request origin rejected.',{status:403});
 if(Number(request.headers.get('content-length'))>8192)return new Response('Form too large.',{status:413});
 const raw=await request.text();if(raw.length>8192)return new Response('Form too large.',{status:413});
 const next=safeReturnPath(new URLSearchParams(raw).get('return_to'));
 const response=NextResponse.redirect(new URL('/signup?status=provider',origin),303);response.headers.set('Cache-Control','private, no-store');response.headers.set('Referrer-Policy','no-referrer');
 if(!githubAuthAvailable(process.env)||!publicSignupEnabled(process.env)||process.env.ORBIT_GITHUB_LOGIN_ENABLED!=='1')return response;
 try{
  const db=requestDatabase(process.env,{getAll:()=>request.cookies.getAll(),setAll(values,headers){for(const {name,value,options} of values)response.cookies.set(name,value,options);for(const [key,value] of Object.entries(headers))response.headers.set(key,value);}});
  const {data,error}=await db.auth.signInWithOAuth({provider:'github',options:{redirectTo:origin+'/auth/confirm?next='+encodeURIComponent(next),skipBrowserRedirect:true,scopes:'read:user user:email'}});
  if(error||!data.url)return response;
  // The SDK may only redirect to this project's Auth authorize endpoint.
  const destination=new URL(data.url),project=new URL(supabaseConfig(process.env).url);
  if(destination.origin!==project.origin||destination.pathname!=='/auth/v1/authorize')return response;
  response.headers.set('Location',destination.href);return response;
 }catch{return response;}
}
