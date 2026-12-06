import {getWorkspaceUser,requireWorkspaceUser} from '@/lib/server/identity';
import {load} from '@/lib/server/store';
import {publicState} from '@/lib/server/credentials';
import WorkspaceApp from '@/components/WorkspaceApp';
import LandingPage from '@/components/public/LandingPage';
import './public.css';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const user=await getWorkspaceUser();
 if(!user){const query=await searchParams;if(Object.keys(query).length){const params=new URLSearchParams();for(const [key,value] of Object.entries(query))if(typeof value==='string')params.set(key,value);await requireWorkspaceUser('/?'+params);}return <LandingPage/>;}
 const state=await load(user.userId);
 if(!state.onboarding&&!state.tasks.length&&!state.attempts.length&&!state.problems.length){const {redirect}=await import('next/navigation');redirect('/start');}
 return <WorkspaceApp initial={publicState(state)} attachmentOwner={user.userId}/>;
}
