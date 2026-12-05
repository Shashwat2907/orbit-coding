import {NextResponse,type NextRequest} from 'next/server';
import {requestDatabase} from '@/lib/supabase/clients';
import {configuredOrigin,workspaceUserAllowed,safeReturnPath,sameOriginWrite} from '@/lib/auth/policy';
import {independentRuntime} from '@/lib/server/identity';
import {authProvider} from '@/lib/auth/provider';
import {selfHostedAuth} from '@/lib/auth/self-hosted-node';
import {selfHostedSessionForm} from '@/lib/auth/self-hosted-http';
import {signinFailure} from '@/lib/auth/signin-failure';
export async function POST(request:NextRequest){
  if(!independentRuntime)return new Response(null,{status:404});
  if(authProvider(process.env)==='self-hosted')return selfHostedSessionForm(request,process.env,selfHostedAuth);
  let origin:string;
  try{origin=configuredOrigin(process.env.ORBIT_APP_ORIGIN);}catch{return new Response('Sign-in is not configured.',{status:503});}
  if(!sameOriginWrite(request,origin)){
    if(process.env.NODE_ENV==='development'){
      // Origin-only diagnostics: never log form bodies, cookies or credentials.
      const reported=request.headers.get('origin');let observed='missing-or-invalid';
      try{const url=new URL(reported||'');if(['http:','https:'].includes(url.protocol))observed=url.origin;}catch{}
      const site=request.headers.get('sec-fetch-site');
      console.info(JSON.stringify({event:'orbit_auth_origin_rejected',configuredOrigin:origin,observedOrigin:observed,
        fetchSite:['same-origin','same-site','cross-site','none'].includes(site||'')?site:'missing-or-invalid'}));
    }
    return new Response('Request origin rejected.',{status:403});
  }
  if(Number(request.headers.get('content-length'))>8192)return new Response('Form too large.',{status:413});
  const raw=await request.text();
  if(raw.length>8192)return new Response('Form too large.',{status:413});
  const form=new URLSearchParams(raw);
  const destination=safeReturnPath(form.get('return_to'));
  // Check the browser's next request before entering the learning workspace.
  // A rejected/missing cookie must not become a silent sign-in loop.
  const response=NextResponse.redirect(new URL('/auth/complete?return_to='+encodeURIComponent(destination),origin),303);
  response.headers.set('Cache-Control','private, no-store');
  response.headers.set('Pragma','no-cache');
  response.headers.set('Expires','0');
  const fail=(message:string)=>{
    // Preserve clearing/refreshed cookies on failure redirects too.
    response.headers.set('Location',new URL('/signin?error='+message+'&return_to='+encodeURIComponent(destination),origin).href);
    if(process.env.ORBIT_AUTH_DIAGNOSTICS==='1')console.info(JSON.stringify({event:'orbit_auth_signin',outcome:message}));
    return response;
  };
  try{
    const db=requestDatabase(process.env,{getAll:()=>request.cookies.getAll(),setAll(values,headers){
      for(const {name,value,options} of values){request.cookies.set(name,value);response.cookies.set(name,value,options);}
      for(const [key,value] of Object.entries(headers))response.headers.set(key,value);
    }});
    if(form.get('action')==='signout'){
      const {error}=await db.auth.signOut({scope:'local'});
      return fail(error?'unavailable':'signed-out');
    }
    const email=form.get('email')||'',password=form.get('password')||'';
    if(email.length>254||password.length>1024||!email||!password)return fail('invalid');
    // No signup or invitation side effect: this pilot accepts existing accounts.
    const {data,error}=await db.auth.signInWithPassword({email,password});
    if(error||!data.user){
      if(process.env.NODE_ENV==='development'||process.env.ORBIT_AUTH_DIAGNOSTICS==='1')console.info(JSON.stringify({event:'orbit_auth_signin_failed',
        code:error?.code&&/^[a-z0-9_]{1,80}$/.test(error.code)?error.code:'unavailable',status:error?.status||null}));
      return fail(signinFailure(error));
    }
    if(!workspaceUserAllowed(data.user,process.env)){
      await db.auth.signOut({scope:'local'});
      return fail('invalid');
    }
    if(process.env.ORBIT_AUTH_DIAGNOSTICS==='1')console.info(JSON.stringify({event:'orbit_auth_signin',outcome:'accepted',cookieWrites:response.cookies.getAll().filter(c=>c.value).length}));
    return response;
  }catch(error){
    if(process.env.ORBIT_AUTH_DIAGNOSTICS==='1')console.info(JSON.stringify({event:'orbit_auth_exception',type:error instanceof Error&&['TypeError','AuthApiError','AuthRetryableFetchError','AuthUnknownError'].includes(error.name)?error.name:'unavailable'}));
    return fail('unavailable');
  }
}
