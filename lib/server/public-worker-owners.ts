import {createClient} from '@supabase/supabase-js';
import {randomInt} from 'node:crypto';
import {z} from 'zod';
import {publicSignupEnabled,workspaceUserAllowed} from '../auth/policy.ts';
import {authProvider} from '../auth/provider.ts';
type Member={id:string;is_anonymous?:boolean;email_confirmed_at?:string|null;banned_until?:string};
type ListPage=(page:number)=>Promise<{users:Member[];nextPage?:number|null}>;
/** Server-only Auth directory read. Never logs or returns email/profile fields. */
export async function publicWorkerOwners(env:Record<string,string|undefined>,signal:AbortSignal,listPage?:ListPage){
 if(!publicSignupEnabled(env))throw new Error('Public account discovery is disabled.');
 if(!listPage&&authProvider(env)==='self-hosted'){
  const {selfHostedOwnerPage}=await import('../auth/self-hosted-node.ts');
  listPage=page=>selfHostedOwnerPage(page,signal);
 }
 if(!listPage){
  const url=z.string().url().parse(env.NEXT_PUBLIC_SUPABASE_URL);if(new URL(url).protocol!=='https:')throw new Error('Auth directory requires HTTPS.');
  const key=z.string().min(20).parse(env.SUPABASE_STORAGE_SECRET_KEY);
  const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(input,init)=>fetch(input,{...init,signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])})}});
  listPage=async page=>{const {data,error}=await client.auth.admin.listUsers({page,perPage:100});if(error)throw new Error('Public account discovery is unavailable.');return {users:data.users,nextPage:data.nextPage};};
 }
 const owners=new Set<string>();
 for(let page=1;page<=10;page++){
  signal.throwIfAborted();const result=await listPage(page);signal.throwIfAborted();
  for(const user of result.users)if(workspaceUserAllowed(user,env)&&!(user.banned_until&&Date.parse(user.banned_until)>Date.now()))owners.add(user.id);
  if(result.nextPage===null||result.nextPage===0||(result.nextPage===undefined&&result.users.length<100))return shuffle([...owners]);
  if(page===10)throw new Error('Auth directory exceeds the current bounded beta discovery limit.');
 }
 return shuffle([...owners]);
}
function shuffle(values:string[]){for(let i=values.length-1;i>0;i--){const j=randomInt(i+1);[values[i],values[j]]=[values[j],values[i]];}return values;}
