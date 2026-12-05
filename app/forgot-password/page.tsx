import {publicAuthFlowsAvailable} from '@/lib/auth/provider';
import type {Metadata} from 'next';
import AuthPage from '@/components/public/AuthPage';
import '../public.css';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Recover your account — Orbit'};
export default async function Forgot({searchParams}:{searchParams:Promise<{status?:string}>}){return <AuthPage kind="recover" enabled={publicAuthFlowsAvailable(process.env)&&process.env.ORBIT_EMAIL_SIGNUP_ENABLED==='1'} status={(await searchParams).status}/>;}
