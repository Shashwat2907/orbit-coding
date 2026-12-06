import {dsaCoachingMessages} from './dsa-workspace.ts';
import {problemIdentity,accepted} from './problem-history.ts';
import type {Workspace,Attempt,Task,Message} from './types';
import {learningAttempt,learningMessages} from './learning-evidence.ts';
import {complete} from './planning.ts';
export function practiceKind(a:Attempt,attempts:Attempt[],tasks:Workspace['tasks']):NonNullable<Attempt['practice']>{
 const task=tasks.find(t=>t.id===a.taskId);
 if(revisionTask(task))return 'revision';
 const previous=attempts.filter(b=>b.id!==a.id&&problemIdentity(b.problemUrl)===problemIdentity(a.problemUrl)&&b.timestamp<a.timestamp);
 if(previous.some(accepted))return 'resubmission';
 return accepted(a)?'first_solve':'attempt';
}
const revisionTask=(task:Task|undefined)=>Boolean(task&&/revision|recall|re-solve/i.test(task.type+' '+task.instructions));
function group<T>(groups:Map<string,T[]>,key:string,value:T){const items=groups.get(key);if(items)items.push(value);else groups.set(key,[value]);}
export function learningQueue(s:Workspace,day:string){
 s={...s,attempts:s.attempts.filter(learningAttempt),messages:learningMessages(dsaCoachingMessages(s))};
 const missed=s.tasks.filter(t=>t.track==='dsa'&&!t.savedResource&&s.setupAcknowledged&&t.date>=s.settings.startDate&&t.date<day&&!complete(t)&&t.status!=='solved'&&t.scope!=='Optional');
 const checks=s.tasks.filter(t=>t.track==='dsa'&&!t.savedResource&&t.status==='solved');
 // Normalize each distinct link once. Keep source order inside each group:
 // recall prompts and the latest coaching trigger intentionally use that order.
 const identities=new Map<string,string>();
 const identity=(url:string)=>{let key=identities.get(url);if(key===undefined){key=problemIdentity(url);identities.set(url,key);}return key;};
 const attemptsByProblem=new Map<string,Attempt[]>(),slotsByProblem=new Map<string,Task[]>(),hintsByProblem=new Map<string,Message[]>(),tasksById=new Map<string,Task>();
 for(const attempt of s.attempts)group(attemptsByProblem,identity(attempt.problemUrl),attempt);
 for(const task of s.tasks){if(!tasksById.has(task.id))tasksById.set(task.id,task);if(task.track==='dsa'&&task.scope!=='Optional'&&/revision/i.test(task.type)&&!complete(task))group(slotsByProblem,identity(task.resource),task);}
 for(const message of s.messages)if(message.role==='assistant'&&typeof message.conversationId==='string'&&message.conversationId.startsWith('problem:')&&['hint','solution'].includes(message.assistance||''))group(hintsByProblem,message.conversationId.slice(8),message);
 const revisions=s.problems.flatMap(p=>{
  const key=identity(p.url),attempts=attemptsByProblem.get(key)||[],slots=slotsByProblem.get(key)||[],hints=hintsByProblem.get(key)||[];
  const assisted=['No','Partial','Assisted'].includes(p.assistance);
  if(!slots.length&&p.revision!=='Yes'&&!assisted&&!hints.length)return [];
  const latestRevision=attempts.filter(a=>accepted(a)&&revisionTask(tasksById.get(a.taskId||''))).sort((a,b)=>b.timestamp.localeCompare(a.timestamp))[0];
  const trigger=hints.at(-1)?.timestamp;
  // Acceptance leaves a learning check; a confirmed independent outcome can retire the opportunity.
  const latestTask=latestRevision&&tasksById.get(latestRevision.taskId||'');
  if(latestTask?.status==='independent'&&(!trigger||latestRevision!.timestamp>trigger)&&p.revision!=='Yes'&&!slots.length)return [];
  const slot=slots.slice().sort((a,b)=>a.date.localeCompare(b.date))[0];
  return [{problemId:p.id,title:p.title,url:p.url,taskId:slot?.id,date:slot?.date||null,reason:slot?'Planned recall':hints.length?'Coached reasoning':assisted?'Assisted history':'Marked for revision',state:slot?.status==='solved'?'learning_check':slot&&slot.date<=day?'due':'upcoming',prompt:attempts.slice().reverse().find(a=>a.review)?.review?.recallPrompt||'Reconstruct the invariant from a blank editor, then test a boundary case.'}];
 }).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999'));
 return {missed,checks,revisions};
}
