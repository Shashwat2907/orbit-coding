import {after,NextResponse,type NextRequest} from 'next/server';
import {requestDatabase} from '@/lib/supabase/clients';
import {configuredOrigin,publicSignupEnabled,sameOriginWrite} from '@/lib/auth/policy';
import {z} from 'zod';
import {authProvider,publicAuthFlowsAvailable} from '@/lib/auth/provider';
import {selfHostedRegisterForm} from '@/lib/auth/self-hosted-public';
import {hostedPasswordRecoveryAvailable} from '@/lib/auth/mail-config';
import {deliverAuthMail,selfHostedAuth} from '@/lib/auth/self-hosted-node';
export async function POST(request:NextRequest){
 if(authProvider(process.env)==='self-hosted'){
  const response=await selfHostedRegisterForm(request,process.env,selfHostedAuth);
  // Drain the durable outbox after sending the same response for known and unknown addresses.
  if(hostedPasswordRecoveryAvailable(process.env)&&response.headers.get('Location')?.endsWith('/forgot-password?status=sent')){
   after(async()=>{
    try{
     const result=await deliverAuthMail(AbortSignal.timeout(75_000));
     if(result.retried||result.failed||result.quotaLimited)console.warn('Orbit recovery mail delivery is pending or failed.',result);
    }catch{console.error('Orbit recovery mail could not be processed.');}
   });
  }
  return response;
 }
 const origin=configuredOrigin(process.env.ORBIT_APP_ORIGIN);
 if(!sameOriginWrite(request,origin))return new Response('Request origin rejected.',{status:403});
 if(Number(request.headers.get('content-length'))>8192)return new Response('Form too large.',{status:413});
 const raw=await request.text();if(raw.length>8192)return new Response('Form too large.',{status:413});
 const form=new URLSearchParams(raw),recover=form.get('action')==='recover',path=recover?'/forgot-password':'/signup';
 const response=NextResponse.redirect(new URL(path+'?status=sent',origin),303);
 response.headers.set('Cache-Control','private, no-store');response.headers.set('Referrer-Policy','no-referrer');
 const fail=(status:string)=>{response.headers.set('Location',new URL(path+'?status='+status,origin).href);return response;};
 if(!publicAuthFlowsAvailable(process.env))return fail('closed');
 if(!recover&&(!publicSignupEnabled(process.env)||process.env.ORBIT_EMAIL_SIGNUP_ENABLED!=='1'))return fail('closed');
 if(recover&&process.env.ORBIT_EMAIL_SIGNUP_ENABLED!=='1')return fail('closed');
 if(form.get('website'))return response;
 const email=z.string().email().max(254).safeParse(form.get('email'));
 if(!email.success)return fail('invalid');
 const password=form.get('password')||'';
 if(!recover&&(password.length<12||password.length>1024))return fail('weak');
 if(!recover&&(password!==form.get('confirm')||form.get('privacy')!=='accepted'))return fail(password!==form.get('confirm')?'mismatch':'invalid');
 try{
  const db=requestDatabase(process.env,{getAll:()=>request.cookies.getAll(),setAll(values,headers){for(const {name,value,options} of values)response.cookies.set(name,value,options);for(const [key,value] of Object.entries(headers))response.headers.set(key,value);}});
  const redirectTo=origin+'/auth/confirm?next='+encodeURIComponent(recover?'/reset-password':'/start');
  if(recover){const {error}=await db.auth.resetPasswordForEmail(email.data,{redirectTo});if(error)return fail('unavailable');}
  else{const {data,error}=await db.auth.signUp({email:email.data,password,options:{emailRedirectTo:redirectTo}});if(error)return fail('unavailable');if(data.session)await db.auth.signOut({scope:'local'});}
  return response;
 }catch{return fail('unavailable');}
}
