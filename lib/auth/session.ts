import {NextResponse,type NextRequest} from 'next/server';
import {requestDatabase} from '../supabase/clients';
import {authProvider} from './provider';

export async function refreshSession(request:NextRequest){
  let response=NextResponse.next({request});
  // Self-hosted sessions are checked against SQL in the page/API identity
  // boundary. Proxy never treats the mere presence of a cookie as identity.
  if(authProvider(process.env)==='self-hosted'){
    response.headers.set('Cache-Control','private, no-store');
    response.headers.set('Pragma','no-cache');response.headers.set('Expires','0');
    return response;
  }
  const db=requestDatabase(process.env,{
    getAll:()=>request.cookies.getAll(),
    setAll(values,headers){
      for(const {name,value} of values)request.cookies.set(name,value);
      const previous=response;
      response=NextResponse.next({request});
      for(const cookie of previous.cookies.getAll())response.cookies.set(cookie);
      for(const {name,value,options} of values)response.cookies.set(name,value,options);
      for(const [name,value] of Object.entries(headers))response.headers.set(name,value);
    },
  });
  await db.auth.getClaims();
  response.headers.set('Cache-Control','private, no-store');
  response.headers.set('Pragma','no-cache');
  response.headers.set('Expires','0');
  return response;
}
