import {problemIdentity,accepted} from './problem-history.ts';
import type {Workspace,Attempt} from './types';
import {learningAttempt,learningMessages} from './learning-evidence.ts';
import {complete} from './planning.ts';
export function practiceKind(a:Attempt,attempts:Attempt[],tasks:Workspace['tasks']):NonNullable<Attempt['practice']>{
 const task=tasks.find(t=>t.id===a.taskId);
 if(task&&/revision|recall|re-solve/i.test(task.type+' '+task.instructions))return 'revision';
 const previous=attempts.filter(b=>b.id!==a.id&&problemIdentity(b.problemUrl)===problemIdentity(a.problemUrl)&&b.timestamp<a.timestamp);
 if(previous.some(accepted))return 'resubmission';
 return accepted(a)?'first_solve':'attempt';
}
export function learningQueue(s:Workspace,day:string){
 s={...s,attempts:s.attempts.filter(learningAttempt),messages:learningMessages(s.messages)};
 const missed=s.tasks.filter(t=>s.setupAcknowledged&&t.date>=s.settings.startDate&&t.date<day&&!complete(t)&&t.status!=='solved'&&t.scope!=='Optional');
 const checks=s.tasks.filter(t=>t.status==='solved');
 const revisions=s.problems.flatMap(p=>{
  const attempts=s.attempts.filter(a=>problemIdentity(a.problemUrl)===problemIdentity(p.url));
  const slots=s.tasks.filter(t=>t.track==='dsa'&&t.scope!=='Optional'&&/revision/i.test(t.type)&&problemIdentity(t.resource)===problemIdentity(p.url)&&!complete(t));
  const hints=s.messages.filter(m=>m.role==='assistant'&&m.conversationId==='problem:'+problemIdentity(p.url)&&['hint','solution'].includes(m.assistance||''));
  const assisted=['No','Partial','Assisted'].includes(p.assistance);
  if(!slots.length&&p.revision!=='Yes'&&!assisted&&!hints.length)return [];
  const latestRevision=attempts.filter(a=>accepted(a)&&practiceKind(a,attempts,s.tasks)==='revision').sort((a,b)=>b.timestamp.localeCompare(a.timestamp))[0];
  const trigger=hints.at(-1)?.timestamp;
  // Acceptance leaves a learning check; a confirmed independent outcome can retire the opportunity.
  const latestTask=latestRevision&&s.tasks.find(t=>t.id===latestRevision.taskId);
  if(latestTask?.status==='independent'&&(!trigger||latestRevision!.timestamp>trigger)&&p.revision!=='Yes'&&!slots.length)return [];
  const slot=slots.sort((a,b)=>a.date.localeCompare(b.date))[0];
  return [{problemId:p.id,title:p.title,url:p.url,taskId:slot?.id,date:slot?.date||null,reason:slot?'Planned recall':hints.length?'Coached reasoning':assisted?'Assisted history':'Marked for revision',state:slot?.status==='solved'?'learning_check':slot&&slot.date<=day?'due':'upcoming',prompt:attempts.slice().reverse().find(a=>a.review)?.review?.recallPrompt||'Reconstruct the invariant from a blank editor, then test a boundary case.'}];
 }).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999'));
 return {missed,checks,revisions};
}
