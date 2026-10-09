import {endpoint,json,HttpError} from '@/lib/server/http';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {getDb} from '@/db';
import {workspaces} from '@/db/schema';
import {synchronize} from '@/lib/server/synchronization';
// Private Sites dispatch authenticates service access before this Worker.
export async function POST(r:Request){return endpoint(async()=>{const user=await getChatGPTUser(),url=new URL(r.url);if(!user&&(url.origin!=='https://shashwat-coding-workspace.vastbud.chatgpt.site'||r.headers.get('X-Orbit-Service')!=='1'))throw new HttpError(401,'Private service authorization required.');const rows=await getDb().select({owner:workspaces.owner}).from(workspaces),results=[];for(const row of rows){if(user&&row.owner!==user.userId)continue;results.push(await synchronize(row.owner));}return json({ok:true,workspaces:results});});}
