import {NextResponse,type NextRequest} from 'next/server';
import {requestDatabase} from '@/lib/supabase/clients';
import {configuredOrigin,workspaceUserAllowed,safeReturnPath} from '@/lib/auth/policy';
import {independentRuntime,getWorkspaceUser} from '@/lib/server/identity';
import {authProvider} from '@/lib/auth/provider';

export async function GET(request:NextRequest){
  if(!independentRuntime)return new Response(null,{status:404});
  const origin=configuredOrigin(process.env.ORBIT_APP_ORIGIN);
  const destination=safeReturnPath(request.nextUrl.searchParams.get('return_to'));
  const response=NextResponse.redirect(new URL(destination,origin),303);
  response.headers.set('Cache-Control','private, no-store');
  response.headers.set('Pragma','no-cache');
  response.headers.set('Expires','0');
  const fail=(reason:'browser-session'|'unavailable'|'invalid')=>{
    if(process.env.ORBIT_AUTH_DIAGNOSTICS==='1')console.info(JSON.stringify({event:'orbit_auth_completion',outcome:reason}));
    response.headers.set('Location',new URL('/signin?error='+reason+'&return_to='+encodeURIComponent(destination),origin).href);
    return response;
  };
  try{
    if(authProvider(process.env)==='self-hosted')return await getWorkspaceUser()?response:fail('browser-session');
    const db=requestDatabase(process.env,{getAll:()=>request.cookies.getAll(),setAll(values,headers){
      for(const {name,value,options} of values){request.cookies.set(name,value);response.cookies.set(name,value,options);}
      for(const [name,value] of Object.entries(headers))response.headers.set(name,value);
    }});
    const {data,error}=await db.auth.getUser();
    if(error||!data.user)return fail(error?.name==='AuthSessionMissingError'?'browser-session':'unavailable');
    if(!workspaceUserAllowed(data.user,process.env))return fail('invalid');
    if(process.env.ORBIT_AUTH_DIAGNOSTICS==='1')console.info(JSON.stringify({event:'orbit_auth_completion',outcome:'verified'}));
    return response;
  }catch{return fail('unavailable');}
}
