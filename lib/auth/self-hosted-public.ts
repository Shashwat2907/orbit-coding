import {z} from 'zod';
import type {createSelfHostedAuth} from './self-hosted-core.ts';
import {selfHostedUserAllowed} from './self-hosted-core.ts';
import {configuredOrigin,publicSignupEnabled,sameOriginWrite} from './policy.ts';
import {selfHostedEmailAvailable,selfHostedPasswordRecoveryAvailable} from './mail-config.ts';
import {selfHostedRequest} from './self-hosted-http.ts';
type Auth=ReturnType<typeof createSelfHostedAuth>;
type Env=Record<string,string|undefined>;
const privateHeaders={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','Pragma':'no-cache'};
const resetCookie=(origin:string)=>origin.startsWith('https:')?'__Secure-orbit-auth.reset_token':'orbit-auth.reset_token';
function redirect(origin:string,path:string,cookies:string[]=[]){
 const headers=new Headers({...privateHeaders,Location:origin+path});for(const cookie of cookies)headers.append('set-cookie',cookie);
 return new Response(null,{status:303,headers});
}
function resetHeader(origin:string,token:string,clear=false){return resetCookie(origin)+'='+token+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+(clear?0:900)+(origin.startsWith('https:')?'; Secure':'');}
export function resetTokenCookieName(env:Env){return resetCookie(configuredOrigin(env.ORBIT_APP_ORIGIN));}
function tokenFrom(request:Request,origin:string){return(request.headers.get('cookie')||'').split(';').map(value=>value.trim()).find(value=>value.startsWith(resetCookie(origin)+'='))?.slice(resetCookie(origin).length+1)||'';}
async function formInput(request:Request,origin:string){
 if(!sameOriginWrite(request,origin))return new Response('Request origin rejected.',{status:403,headers:privateHeaders});
 if(Number(request.headers.get('content-length'))>8192)return new Response('Form too large.',{status:413,headers:privateHeaders});
 const raw=await request.text();if(raw.length>8192)return new Response('Form too large.',{status:413,headers:privateHeaders});
 return new URLSearchParams(raw);
}
export async function selfHostedRegisterForm(request:Request,env:Env,getAuth:()=>Promise<Auth>){
 const origin=configuredOrigin(env.ORBIT_APP_ORIGIN),form=await formInput(request,origin);if(form instanceof Response)return form;
 const action=form.get('action'),recover=action==='recover',resend=action==='resend',page=recover?'/forgot-password':'/signup';
 const fail=(status:string)=>redirect(origin,page+'?status='+status);
 if(recover?!selfHostedPasswordRecoveryAvailable(env):!selfHostedEmailAvailable(env)||!publicSignupEnabled(env))return fail('closed');
 if(form.get('website'))return fail('sent');
 const email=z.string().email().max(254).safeParse(form.get('email')?.trim().toLowerCase());if(!email.success)return fail('invalid');
 const password=form.get('password')||'';
 if(!recover&&!resend){
  if(password.length<12||password.length>1024)return fail('weak');
  if(password!==form.get('confirm'))return fail('mismatch');
  if(form.get('privacy')!=='accepted')return fail('invalid');
 }
 try{
  const endpoint=recover?'/request-password-reset':resend?'/send-verification-email':'/sign-up/email';
  const body=recover?{email:email.data,redirectTo:origin+'/reset-password'}:resend?{email:email.data,callbackURL:origin+'/signin?status=verified'}:
   {name:'Orbit learner',email:email.data,password,callbackURL:origin+'/signin?status=verified'};
  const result=await(await getAuth()).handler(selfHostedRequest(origin,endpoint,new Request(origin),body));
  return fail(result.ok?'sent':result.status===429?'rate-limited':'unavailable');
 }catch{return fail('unavailable');}
}
/** Reset links prove mailbox access, not a reusable workspace sign-in. */
export async function validResetToken(token:string,env:Env,getAuth:()=>Promise<Auth>){
 if(!selfHostedPasswordRecoveryAvailable(env)||!/^[a-zA-Z0-9_-]{20,256}$/.test(token))return false;
 try{
  const context=await(await getAuth()).$context;
  const record=await context.internalAdapter.findVerificationValue('reset-password:'+token);
  if(!record||record.expiresAt<=new Date())return false;
  const user=await context.internalAdapter.findUserById(record.value);
  return selfHostedUserAllowed(user,env);
 }catch{throw new Error('Account recovery is temporarily unavailable.');}
}
export async function selfHostedConfirmation(request:Request,env:Env,getAuth:()=>Promise<Auth>){
 const origin=configuredOrigin(env.ORBIT_APP_ORIGIN),query=new URL(request.url).searchParams,kind=query.get('kind'),token=query.get('token')||'';
 if(kind==='reset'?!selfHostedPasswordRecoveryAvailable(env):!selfHostedEmailAvailable(env))return redirect(origin,kind==='reset'?'/forgot-password?status=closed':'/signup?status=closed');
 try{
  if(kind==='reset'){
   if(!await validResetToken(token,env,getAuth))return redirect(origin,'/forgot-password?status=expired',[resetHeader(origin,'',true)]);
   return redirect(origin,'/reset-password',[resetHeader(origin,token)]);
  }
  if(kind!=='verify'||!token||token.length>4096)return redirect(origin,'/signup?status=expired');
  // Fixed callback and no current-user cookie: verifying a link cannot swap or
  // mint a browser login, or redirect a proof token to a caller-chosen site.
  const target='/verify-email?'+new URLSearchParams({token,callbackURL:origin+'/signin?status=verified'});
  const result=await(await getAuth()).handler(selfHostedRequest(origin,target,new Request(origin)));
  return redirect(origin,result.headers.get('location')===origin+'/signin?status=verified'?'/signin?status=verified':'/signup?status=expired');
 }catch{return redirect(origin,(kind==='reset'?'/forgot-password':'/signup')+'?status=unavailable');}
}
export async function selfHostedPasswordForm(request:Request,env:Env,getAuth:()=>Promise<Auth>){
 const origin=configuredOrigin(env.ORBIT_APP_ORIGIN),form=await formInput(request,origin);if(form instanceof Response)return form;
 const fail=(status:string)=>redirect(origin,'/reset-password?status='+status),password=form.get('password')||'';
 if(password.length<12||password.length>1024)return fail('weak');if(password!==form.get('confirm'))return fail('mismatch');
 try{
  const token=tokenFrom(request,origin);
  if(!await validResetToken(token,env,getAuth))return redirect(origin,'/forgot-password?status=expired',[resetHeader(origin,'',true)]);
  const auth=await getAuth(),result=await auth.handler(selfHostedRequest(origin,'/reset-password',request,{newPassword:password,token}));
  if(!result.ok)return result.status===429?fail('rate-limited'):redirect(origin,'/forgot-password?status=expired',[resetHeader(origin,'',true)]);
  const logout=await auth.handler(selfHostedRequest(origin,'/sign-out',request,{}));
  return redirect(origin,'/signin?status=changed',[resetHeader(origin,'',true),...logout.headers.getSetCookie()]);
 }catch{return fail('unavailable');}
}
