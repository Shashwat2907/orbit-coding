import {NextResponse,type NextRequest} from 'next/server';
import {refreshSession} from './lib/auth/session';
import {independentRuntime} from '@/lib/server/identity';
import {canonicalLocalAuthUrl,configuredOrigin} from './lib/auth/policy';
export async function proxy(request:NextRequest){
  if(!independentRuntime)return NextResponse.next();
  // Extension endpoints use their scoped bearer grant, not website cookies.
  if(request.nextUrl.pathname.startsWith('/api/extension/device/'))return NextResponse.next();
  try{const canonical=canonicalLocalAuthUrl(request,configuredOrigin(process.env.ORBIT_APP_ORIGIN));if(canonical)return NextResponse.redirect(canonical);return await refreshSession(request);}
  catch{return NextResponse.json({error:'Sign-in is temporarily unavailable.'},{status:503,headers:{'Cache-Control':'private, no-store'}});}
}
export const config={matcher:['/','/signin','/signup','/forgot-password','/setup/verify','/start','/reset-password','/api/:path*']};
