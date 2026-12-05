import type {Workspace,Task,Attempt,DevelopmentChange} from './types.ts';
import {complete,ready,remaining,today} from './planning.ts';
import {learningAttempt} from './learning-evidence.ts';
import {accepted,problemIdentity} from './problem-history.ts';

export function validDashboardDay(day:string){
 return /^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day+'T12:00:00Z'))&&new Date(day+'T12:00:00Z').toISOString().slice(0,10)===day;
}
export function dashboardPlanAction(s:Pick<Workspace,'setupAcknowledged'>,initial:boolean){return initial&&!s.setupAcknowledged?'initial':'create';}
export function dashboardNextTask(s:Workspace,day:string,filter='all'):{task:Task;kind:'session'|'learning_check'|'focus'}|undefined{
 const active=s.sessions.find(x=>!x.endedAt),activeTask=s.tasks.find(t=>t.id===active?.taskId);
 if(activeTask)return {task:activeTask,kind:activeTask.status==='solved'?'learning_check':'session'};
 const dates=new Set((s.studyBlocks||[]).filter(b=>b.date===day).map(b=>b.taskId));
 const candidates=s.tasks.filter(t=>!t.savedResource&&(filter==='all'||t.track===filter)&&!complete(t)&&ready(t,s.tasks)&&(dates.has(t.id)||t.date<=day));
 const checks=candidates.filter(t=>t.status==='solved').sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
 if(checks[0])return {task:checks[0],kind:'learning_check'};
 const focus=candidates.filter(t=>!['blocked','deferred','solved'].includes(t.status)&&remaining(t)>0&&(t.scope!=='Optional'||t.date===day||dates.has(t.id)))
  .sort((a,b)=>Number(!(dates.has(a.id)||a.date===day))-Number(!(dates.has(b.id)||b.date===day))||a.date.localeCompare(b.date)||a.id.localeCompare(b.id))[0];
 return focus?{task:focus,kind:'focus'}:undefined;
}
export type DashboardActivity={day:string;revision:number;submissions:number;acceptedSubmissions:number;solvedProblems:number;commits:number;recentAttempts:Pick<Attempt,'id'|'provider'|'title'|'verdict'|'timestamp'|'problemUrl'>[];recentCommits:Pick<DevelopmentChange,'id'|'repo'|'url'|'message'|'timestamp'>[];capturedSeconds:number|null;captureStatus:'available'|'unavailable';};
// This projection runs against the complete owned records, before publicState's
// bounded history window. A preview limit must never become a daily total.
export function dashboardActivity(s:Workspace,day:string):Omit<DashboardActivity,'capturedSeconds'|'captureStatus'>{
 const attempts=s.attempts.filter(a=>learningAttempt(a)&&Number.isFinite(Date.parse(a.timestamp))&&today(new Date(a.timestamp))===day)
  .sort((a,b)=>b.timestamp.localeCompare(a.timestamp)||a.id.localeCompare(b.id));
 const successful=attempts.filter(accepted),solved=new Set(successful.map(a=>problemIdentity(a.problemUrl)));
 const commits=(s.development||[]).filter(c=>Number.isFinite(Date.parse(c.timestamp))&&today(new Date(c.timestamp))===day)
  .sort((a,b)=>b.timestamp.localeCompare(a.timestamp)||a.id.localeCompare(b.id));
 return {day,revision:s.revision,submissions:attempts.length,acceptedSubmissions:successful.length,solvedProblems:solved.size,commits:commits.length,recentAttempts:attempts.slice(0,4).map(({id,provider,title,verdict,timestamp,problemUrl})=>({id,provider,title,verdict,timestamp,problemUrl})),recentCommits:commits.slice(0,2).map(({id,repo,url,message,timestamp})=>({id,repo,url,message,timestamp}))};
}
export function observedTime(seconds:number){const n=Math.max(0,Math.floor(seconds));return n>=3600?`${Math.floor(n/3600)}h ${Math.floor(n%3600/60)}m`:n>=60?`${Math.floor(n/60)}m ${n%60}s`:`${n}s`;}
