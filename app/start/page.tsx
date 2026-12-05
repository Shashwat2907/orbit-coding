import type {Metadata} from 'next';
import {getWorkspaceUser} from '@/lib/server/identity';
import {load} from '@/lib/server/store';
import {onboardingStatus} from '@/lib/domain/onboarding';
import PublicShell from '@/components/public/PublicShell';
import Onboarding from '@/components/public/Onboarding';
import '../public.css';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Set up your workspace — Orbit'};
export default async function Start(){const user=await getWorkspaceUser();const initial=user?onboardingStatus(await load(user.userId)):null;return <PublicShell><main id="public-main" className="public-main"><Onboarding initial={initial}/></main></PublicShell>;}
