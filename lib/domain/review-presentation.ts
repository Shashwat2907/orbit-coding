import type {Insight,Workspace} from './types.ts';
import {reviewChanges,reviewComparison,reviewContext} from './review-feedback.ts';

export type ReviewLane='all'|'next'|'progress';
export function reviewFinding(i:Insight,c:ReturnType<typeof reviewContext>){
 const evidence=[...new Set(i.evidenceIds)].map(id=>{
  const attempt=c.attempts.get(id);
  if(attempt)return {id,title:attempt.title,detail:attempt.verdict+' · '+(attempt.language||'Language unavailable'),at:attempt.timestamp,kind:'attempt-view',type:'Submission'};
  const task=c.tasks.get(id);
  if(task)return {id,title:task.title,detail:task.status.replaceAll('_',' ')+' · planned '+task.date,kind:'task',type:'Task',at:''};
  const problem=c.problems.get(id);
  if(problem)return {id,title:problem.title,detail:problem.topic||'Saved problem',kind:'problem',type:'Problem',at:''};
  const message=c.messages.get(id);
  if(message)return {id,title:message.context?.title||'Saved coaching context',detail:message.role==='assistant'?'Orby reply':'Your question',at:message.timestamp,kind:'conversation',type:'Conversation'};
  const change=c.development.get(id);
  if(change)return {id,title:change.message.split('\n')[0],detail:change.repo,at:change.timestamp,kind:'development',type:'Development'};
  return {id,title:'Find linked record',detail:'Not in the current snapshot',kind:'evidence',type:'Record',at:''};
 });
 const latest=evidence.map(e=>e.at).filter(at=>Number.isFinite(Date.parse(at))).sort((a,b)=>Date.parse(b)-Date.parse(a))[0];
 const generated=i.id.startsWith('analysis-');
 return {finding:i,evidence,latest,generated,label:generated?'AI interpretation':i.kind==='win'?'Observed progress':i.kind==='risk'?'Recorded blocker':'Next step'};
}
export function reviewFindings(s:Workspace){
 const context=reviewContext(s);
 return s.insights.map(i=>({...reviewFinding(i,context),comparison:reviewComparison(s,i,context),changes:reviewChanges(s,i,context)}));
}
export function filterReviewFindings<T extends ReturnType<typeof reviewFinding>>(findings:T[],query:string,lane:ReviewLane,dismissed:boolean,selected?:string){
 const needle=query.trim().toLowerCase();
 const visible=findings.filter(({finding:i,evidence})=>Boolean(i.feedback?.dismissed&&!i.feedback.stale)===dismissed&&(lane==='all'||(lane==='progress'?i.kind==='win':i.kind!=='win'))&&[i.title,i.body,i.action,i.category||'',...evidence.map(e=>e.title)].join(' ').toLowerCase().includes(needle));
 // Sorting this new array never changes the stored finding order.
 return selected?visible.sort((a,b)=>a.finding.id===selected?-1:b.finding.id===selected?1:0):visible;
}
