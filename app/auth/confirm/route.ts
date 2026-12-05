import {NextResponse,type NextRequest} from 'next/server';
import {requestDatabase} from '@/lib/supabase/clients';
import {configuredOrigin,workspaceUserAllowed,safeReturnPath} from '@/lib/auth/policy';
import {authProvider,publicAuthFlowsAvailable} from '@/lib/auth/provider';
import {selfHostedConfirmation} from '@/lib/auth/self-hosted-public';
import {selfHostedAuth} from '@/lib/auth/self-hosted-node';
export async function GET(request:NextRequest){
 if(authProvider(process.env)==='self-hosted')return selfHostedConfirmation(request,process.env,selfHostedAuth);
 const origin=configuredOrigin(process.env.ORBIT_APP_ORIGIN),query=request.nextUrl.searchParams;
 const next=query.has('next')?safeReturnPath(query.get('next')):'/start';
 const response=NextResponse.redirect(new URL(next,origin),303);response.headers.set('Cache-Control','private, no-store');response.headers.set('Referrer-Policy','no-referrer');
 const fail=()=>{response.headers.set('Location',new URL((next==='/reset-password'?'/forgot-password':'/signup')+'?status=expired',origin).href);return response;};
 if(!publicAuthFlowsAvailable(process.env))return fail();
 const code=query.get('code');
 if(!code||code.length>4096)return fail();
 try{
  const db=requestDatabase(process.env,{getAll:()=>request.cookies.getAll(),setAll(values,headers){for(const {name,value,options} of values)response.cookies.set(name,value,options);for(const [key,value] of Object.entries(headers))response.headers.set(key,value);}});
  const result=await db.auth.exchangeCodeForSession(code);
  if(!result||result.error||!result.data.user||!workspaceUserAllowed(result.data.user,process.env))return fail();
  return response;
 }catch{return fail();}
}
