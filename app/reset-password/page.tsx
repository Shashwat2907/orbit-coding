import {publicAuthFlowsAvailable,authProvider} from '@/lib/auth/provider';
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {resetTokenCookieName,validResetToken} from '@/lib/auth/self-hosted-public';
import {selfHostedAuth} from '@/lib/auth/self-hosted-node';
import type {Metadata} from 'next';
import {requireWorkspaceUser} from '@/lib/server/identity';
import AuthPage from '@/components/public/AuthPage';
import '../public.css';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Set a new password — Orbit'};
export default async function Reset({searchParams}:{searchParams:Promise<{status?:string}>}){
 if(authProvider(process.env)==='self-hosted'){
  const token=(await cookies()).get(resetTokenCookieName(process.env))?.value||'';
  if(!await validResetToken(token,process.env,selfHostedAuth))redirect('/forgot-password?status=expired');
 }else await requireWorkspaceUser('/reset-password');
 return <AuthPage kind={publicAuthFlowsAvailable(process.env)?"reset":"recover"} enabled={publicAuthFlowsAvailable(process.env)} status={(await searchParams).status}/>;
}
