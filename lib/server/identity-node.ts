import {cookies,headers} from 'next/headers';
import {redirect} from 'next/navigation';
import {requestDatabase} from '@/lib/supabase/clients';
import {workspaceUserAllowed,safeReturnPath} from '@/lib/auth/policy';
import {authProvider} from '@/lib/auth/provider';
import {selfHostedUserAllowed} from '@/lib/auth/self-hosted-core';
import {selfHostedAuth} from '@/lib/auth/self-hosted-node';
import {getSessionCookie} from 'better-auth/cookies';
export const legacyServiceDispatch=false;
export const independentRuntime=true;

export async function getWorkspaceUser(){
  if(authProvider(process.env)==='self-hosted'){
    const requestHeaders=await headers();
    if(!getSessionCookie(requestHeaders,{cookiePrefix:'orbit-auth'}))return null;
    let session;
    try{session=await(await selfHostedAuth()).api.getSession({headers:requestHeaders});}
    catch{throw new Error('Sign-in is temporarily unavailable.');}
    if(!session||!selfHostedUserAllowed(session.user,process.env))return null;
    return {userId:session.user.id,email:session.user.email,displayName:session.user.name||'Orbit learner',fullName:null};
  }
  const jar=await cookies();
  // Proxy refreshes and writes session cookies before rendering. Never trust a
  // caller's Sites headers or a session object without Auth verification.
  const db=requestDatabase(process.env,{getAll:()=>jar.getAll()});
  const {data,error}=await db.auth.getUser();
  const user=data.user;
  if(process.env.ORBIT_AUTH_DIAGNOSTICS==='1')console.info(JSON.stringify({event:'orbit_auth_identity',
    sessionCookiePresent:jar.getAll().some(c=>c.name.startsWith('sb-')&&Boolean(c.value)),
    verified:Boolean(user)&&!error,allowed:Boolean(user)&&workspaceUserAllowed(user!,process.env),
    errorCode:error?.code&&/^[a-z0-9_]{1,80}$/.test(error.code)?error.code:error?'unavailable':null}));
  if(error||!user||!workspaceUserAllowed(user,process.env)) return null;
  return {userId:user.id,email:user.email||'',displayName:user.email||'Orbit learner',fullName:null};
}
export async function requireWorkspaceUser(returnTo:string){
  const user=await getWorkspaceUser();
  if(user)return user;
  redirect('/signin?return_to='+encodeURIComponent(safeReturnPath(returnTo)));
}
