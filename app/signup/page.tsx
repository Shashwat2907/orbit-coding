import {publicAuthFlowsAvailable,githubAuthAvailable,authProvider} from '@/lib/auth/provider';
import type {Metadata} from 'next';
import AuthPage from '@/components/public/AuthPage';
import {publicSignupEnabled} from '@/lib/auth/policy';
import '../public.css';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Create your account — Orbit'};
export default async function Signup({searchParams}:{searchParams:Promise<{status?:string}>}){return <AuthPage kind="signup" enabled={publicAuthFlowsAvailable(process.env)&&publicSignupEnabled(process.env)&&process.env.ORBIT_EMAIL_SIGNUP_ENABLED==='1'} githubEnabled={githubAuthAvailable(process.env)&&publicSignupEnabled(process.env)&&process.env.ORBIT_GITHUB_LOGIN_ENABLED==='1'} resendAvailable={authProvider(process.env)==="self-hosted"&&publicAuthFlowsAvailable(process.env)} status={(await searchParams).status}/>;}
