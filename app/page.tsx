import {requireChatGPTUser} from './chatgpt-auth';
import {load} from '@/lib/server/store';
import {publicState} from '@/lib/server/credentials';
import WorkspaceApp from '@/components/WorkspaceApp';
export const dynamic='force-dynamic';
export default async function Page(){const user=await requireChatGPTUser('/');return <WorkspaceApp initial={publicState(await load(user.userId))}/>;}
