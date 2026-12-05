import {githubAuthAvailable} from '@/lib/auth/provider';
import {redirect} from 'next/navigation';
import {headers} from 'next/headers';
import {independentRuntime,getWorkspaceUser} from '@/lib/server/identity';
import {safeReturnPath,configuredOrigin,canonicalLocalAuthUrl} from '@/lib/auth/policy';
import AuthPage from '@/components/public/AuthPage';
import '../public.css';
export const dynamic='force-dynamic';
export default async function SignIn({searchParams}:{searchParams:Promise<{error?:string;status?:string;return_to?:string}>}){
  const params=await searchParams,returnTo=safeReturnPath(params.return_to);
  if(!independentRuntime)redirect('/signin-with-chatgpt?return_to='+encodeURIComponent(returnTo));
  // Proxy URL normalization can make an absolute loopback redirect relative.
  // Canonicalize the credential page here so localhost and 127.0.0.1 cannot loop.
  const origin=configuredOrigin(process.env.ORBIT_APP_ORIGIN),host=(await headers()).get('host');
  const authQuery=new URLSearchParams({return_to:returnTo});
  if(['invalid','unavailable','signed-out','browser-session','rate-limited','provider-limit'].includes(params.error||''))authQuery.set('error',params.error!);
  const canonical=canonicalLocalAuthUrl(new Request(origin+'/signin?'+authQuery,{headers:host?{host}:{}}),origin);
  if(canonical)redirect(canonical);
  const user=await getWorkspaceUser();
  return <AuthPage kind="signin" signedIn={Boolean(user)} githubEnabled={githubAuthAvailable(process.env)&&process.env.ORBIT_PUBLIC_SIGNUP_ENABLED==='1'&&process.env.ORBIT_GITHUB_LOGIN_ENABLED==='1'} status={params.error||params.status} returnTo={returnTo}/>;
}
