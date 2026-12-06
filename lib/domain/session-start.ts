import type {Workspace,Session} from './types.ts';
import {ready,complete} from './planning.ts';
export function startTaskSession(s:Workspace,taskId:string|undefined,now:string){
 const task=s.tasks.find(t=>t.id===taskId);
 if(!task)throw new Error('Choose a task first.');
 if(task.track==='web')throw new Error('Archived development tasks are read-only.');
 if(!ready(task,s.tasks))throw new Error('Finish the prerequisite first, or adjust your study schedule.');
 if(complete(task))throw new Error('This task is complete. Select a revision task for a fresh attempt.');
 if(s.sessions.some(x=>!x.endedAt))throw new Error('A session is already open. Resume or finish it first.');
 const session:Session={id:crypto.randomUUID(),taskId:task.id,startedAt:now,resumedAt:now,pausedAt:null,endedAt:null,seconds:0};
 s.sessions.push(session);
 // Reviewing an accepted task must not erase the captured solve while timing it.
 if(task.status!=='solved')task.status='in_progress';
 return session;
}
