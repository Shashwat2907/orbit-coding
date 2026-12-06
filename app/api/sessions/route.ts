import {endpoint,owner,json,body,version,HttpError} from '@/lib/server/http';
import {load,save} from '@/lib/server/store';
import {publicState} from '@/lib/server/credentials';
import {startTaskSession} from '@/lib/domain/session-start';
import {finishTaskSession} from '@/lib/domain/session-finish';
import {z} from 'zod';
import {taskEditRecord} from '@/lib/domain/task-completion';
export async function POST(r:Request){return endpoint(async()=>{const id=await owner(r,true),b=z.object({revision:version,action:z.enum(['start','pause','resume','finish']),taskId:z.string().optional(),sessionId:z.string().optional(),actualMinutes:z.number().min(0).max(720).optional(),assistance:z.enum(['Unknown','Independent','Assisted']).optional(),reflection:z.string().max(4000).optional(),taskDraft:z.object({notes:z.string().max(10000),completedSteps:z.array(z.number().int().nonnegative()),expectedRecord:z.object({notes:z.string(),evidence:z.string(),status:z.string(),completedSteps:z.array(z.number())})}).strict().optional()}).parse(await body(r)),s=await load(id),now=new Date().toISOString();if(b.taskDraft&&b.action!=='finish')throw new Error('Task drafts can only be saved when finishing a session.');if(b.action==='start'){startTaskSession(s,b.taskId,now);}else{const session=s.sessions.find(x=>x.id===b.sessionId);const archived=s.tasks.some(t=>t.id===session?.taskId&&t.track==='web');
 if(!session||session.endedAt){
  if(archived)throw new HttpError(409,'This session is already closed. Refresh to see the saved result.');
  throw new Error('This session is already closed.');
 }
 if(archived&&(b.action!=='finish'||b.taskDraft))throw new HttpError(410,'Use Finish earlier session to save the time and optional reflection.');
 if(b.action==='resume'){if(session.resumedAt)throw new Error('The timer is already running.');session.resumedAt=now;session.pausedAt=null;}else if(b.action==='finish'){if(b.taskDraft){const task=s.tasks.find(t=>t.id===session.taskId);if(!task||JSON.stringify(taskEditRecord(task))!==JSON.stringify(b.taskDraft.expectedRecord))throw new Error('This task changed while you were editing. Your draft is still open; compare the current task before saving.');task.notes=b.taskDraft.notes;task.completedSteps=b.taskDraft.completedSteps;task.updatedAt=now;}finishTaskSession(s,session,now,b);}else{if(session.resumedAt)session.seconds+=Math.max(0,(Date.parse(now)-Date.parse(session.resumedAt))/1000);session.resumedAt=null;session.pausedAt=now;}}return json(publicState(await save(id,s,b.revision,'Session '+b.action)));});}

export async function GET(r:Request){return endpoint(async()=>{const s=await load(await owner(r)),record=s.sessions.find(x=>x.id===new URL(r.url).searchParams.get('id'));if(!record)throw new HttpError(404,'This session is unavailable in your workspace.');const task=s.tasks.find(t=>t.id===record.taskId);return json({...record,title:task?.title||'Study session',archived:task?.track==='web'});});}
