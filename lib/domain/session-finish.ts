import type {Workspace,Session} from './types.ts';

export function finishTaskSession(s:Workspace,session:Session,now:string,input:{actualMinutes?:number;assistance?:string;reflection?:string}={}){
 if(session.endedAt)throw new Error('This session is already closed.');
 const task=s.tasks.find(t=>t.id===session.taskId);
 if(!task)throw new Error('This session’s task is unavailable.');
 const seconds=session.seconds+(session.resumedAt?Math.max(0,(Date.parse(now)-Date.parse(session.resumedAt))/1000):0);
 const minutes=input.actualMinutes??Math.round(seconds/60);
 session.seconds=minutes*60;session.resumedAt=null;session.pausedAt=now;session.endedAt=now;
 session.assistance=input.assistance||'Unknown';session.reflection=input.reflection||'';
 for(const attempt of s.attempts.filter(a=>a.sessionId===session.id))attempt.assistance=session.assistance;
 task.logged+=minutes;
 if(input.reflection)task.notes=(task.notes+'\n'+input.reflection).trim();
 return session;
}
