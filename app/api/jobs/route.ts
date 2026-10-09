import {endpoint,json,HttpError,owner} from '@/lib/server/http';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {getDb} from '@/db';
import {workspaces} from '@/db/schema';
import {synchronize,synchronizeReminders} from '@/lib/server/synchronization';
import {environment,initialWorkspace} from '@/lib/server/store';
import {refreshProvider} from '@/lib/server/providers';
// Private Sites dispatch authenticates service access before this Worker.
async function authorization(r:Request,write=false){const user=await getChatGPTUser(),url=new URL(r.url);if(user){await owner(r,write);return user;}if(url.origin!=='https://shashwat-coding-workspace.vastbud.chatgpt.site'||r.headers.get('X-Orbit-Service')!=='1')throw new HttpError(401,'Private service authorization required.');return null;}
function mode(r:Request){const value=new URL(r.url).searchParams.get('mode')||'sync';if(!['sync','reminders'].includes(value))throw new HttpError(400,'Choose sync or reminders.');return value;}
export async function GET(r:Request){return endpoint(async()=>{await authorization(r);const latest=await environment().BUCKET?.get('__service__/last-'+mode(r)+'.json');return json(latest?JSON.parse(await latest.text()):{lastRun:null});});}
export async function POST(r:Request){return endpoint(async()=>{const user=await authorization(r,true),operation=mode(r),rows=await getDb().select({owner:workspaces.owner}).from(workspaces),results=[];for(const row of rows){if(user&&row.owner!==user.userId)continue;results.push(await(operation==='reminders'?synchronizeReminders(row.owner):synchronize(row.owner)));}const probe:Record<string,unknown>[]=[];if(operation==='sync'&&new URL(r.url).searchParams.get('probe')==='1'){const transient=initialWorkspace();for(const provider of ['leetcode','codeforces','github']){const result=await refreshProvider(transient,'__public_probe__',provider);probe.push({id:result.id,status:result.status,message:result.message,stats:result.stats,lastSync:result.lastSync});}}const receipt={mode:operation,lastRun:new Date().toISOString(),workspaceCount:results.length,workspaces:results,probe};if(!environment().BUCKET)throw new Error('Background status storage is unavailable.');await environment().BUCKET!.put('__service__/last-'+operation+'.json',JSON.stringify(receipt),{httpMetadata:{contentType:'application/json'}});return json({ok:true,...receipt});});}
