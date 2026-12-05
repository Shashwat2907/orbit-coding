import {learningAttempt} from '../domain/learning-evidence';
import {attemptTarget} from '../domain/attempt-target';
import type {Workspace,Attempt} from '../domain/types';
import {snapshot,readCode} from './store';
import {diffLines} from '../domain/diff';
import {complete} from '../domain/planning';
import {problemIdentity,taskForSubmission,registerObservedProblem,matchingProblemTitle} from '../domain/problem-history';
export const canonical=problemIdentity;
type CaptureInput={provider:Attempt['provider'];providerId:string;problemUrl:string;title:string;verdict:string;timestamp:string;language:string;codeforcesParticipation?:Attempt['codeforcesParticipation'];editorEpisodeId?:string;statement?:string;code?:string;runtime?:string;memory?:string;platformTags?:string[];platformRating?:number};
function analyse(s:Workspace,attemptId:string){if(!s.jobs.some(j=>j.kind==='analysis'&&j.payload.attemptId===attemptId&&['pending','running'].includes(j.status)))s.jobs.push({id:crypto.randomUUID(),kind:'analysis',payload:{attemptId},status:'pending',attempts:0,nextAt:new Date().toISOString()});}
async function attachCode(s:Workspace,owner:string,attempt:Attempt,code:string){
 attempt.codeKey=await snapshot(owner,attempt.id,code);
 // History can arrive newest first. Recompute the next captured source as well,
 // so an older imported snapshot becomes its real comparison baseline.
 const sources=s.attempts.filter(a=>learningAttempt(a)&&canonical(a.problemUrl)===canonical(attempt.problemUrl)&&a.codeKey).sort((a,b)=>a.timestamp.localeCompare(b.timestamp)||a.providerId.localeCompare(b.providerId));
 const index=sources.findIndex(a=>a.id===attempt.id);
 for(const position of [index,index+1]){
  if(position<0||position>=sources.length)continue;
  const current=sources[position],previous=sources[position-1];
  if(previous){const lines=diffLines(await readCode(owner,previous.codeKey),current.id===attempt.id?code:await readCode(owner,current.codeKey));current.changeSummary={comparedTo:previous.id,added:lines.filter(l=>l.type==='added').length,removed:lines.filter(l=>l.type==='removed').length};}
  if(current.review&&current.review.comparedTo!==previous?.id){delete current.review;const insight=s.insights?.find(i=>i.id==='analysis-'+current.id);if(insight){insight.body='An earlier source arrived. This comparison is being reviewed against the corrected baseline.';insight.uncertainty='Previous interpretation is stale until analysis finishes.';}}
  analyse(s,current.id);
 }
}
function markSolved(s:Workspace,taskId:string|undefined){const task=s.tasks.find(t=>t.id===taskId);if(task&&!complete(task)&&task.status!=='solved'){task.status='solved';}}
export async function capture(s:Workspace,owner:string,input:CaptureInput){
 if(attemptTarget({id:'incoming',language:input.language,assistance:'Unknown',provider:input.provider,providerId:input.providerId,title:input.title,timestamp:input.timestamp,verdict:input.verdict,problemUrl:input.problemUrl},s.attempts).associationWarning)throw new Error('This problem link conflicts with the saved platform submission. Use its matching problem link; no source or progress was saved.');
 const metadataBefore=s.problems?.find(p=>canonical(p.url)===canonical(input.problemUrl)),beforeMetadata=JSON.stringify([metadataBefore?.platformTags,metadataBefore?.platformRating]);
 const beforeTitle=s.problems?.find(p=>canonical(p.url)===canonical(input.problemUrl))?.title;
 const problem=registerObservedProblem(s,input);const titleChanged=beforeTitle!==undefined&&beforeTitle!==problem.title;const statementChanged=!!input.statement&&problem.statement!==input.statement;if(statementChanged){problem.statement=input.statement;problem.statementCapturedAt=new Date().toISOString();}
 const existing=s.attempts.find(a=>a.provider===input.provider&&a.providerId===input.providerId);
 if(existing){
  let changed=statementChanged||titleChanged||beforeMetadata!==JSON.stringify([problem?.platformTags,problem?.platformRating]);if(statementChanged&&existing.codeKey)analyse(s,existing.id);
  if(input.provider==='codeforces'&&input.codeforcesParticipation&&JSON.stringify(existing.codeforcesParticipation)!==JSON.stringify(input.codeforcesParticipation)){existing.codeforcesParticipation=input.codeforcesParticipation;changed=true;}
  if(input.provider==='leetcode'&&matchingProblemTitle(input.problemUrl,input.title)&&existing.title!==input.title){existing.titleHistory=[...(existing.titleHistory||[]),{title:existing.title,at:new Date().toISOString()}];existing.title=input.title;changed=true;}
  if(!/pending|testing|running|submitted|queued/i.test(input.verdict)){
   for(const key of ['runtime','memory'] as const)if(input[key]!==undefined&&input[key]!==existing[key]){existing[key]=input[key];changed=true;}
  }
  if(input.editorEpisodeId&&!existing.editorEpisodeId){existing.editorEpisodeId=input.editorEpisodeId;changed=true;}
  if(input.code&&!existing.codeKey){await attachCode(s,owner,existing,input.code);changed=true;}
  if(existing.verdict!==input.verdict&&!(['Accepted','OK'].includes(existing.verdict)&&/pending|testing|running|submitted|queued/i.test(input.verdict))){
   existing.verdictHistory=[...(existing.verdictHistory||[{verdict:existing.verdict,observedAt:existing.timestamp}]),{verdict:input.verdict,observedAt:new Date().toISOString()}];existing.verdict=input.verdict;registerObservedProblem(s,input);changed=true;
   if(['Accepted','OK'].includes(input.verdict))markSolved(s,existing.taskId);
   if(existing.codeKey)analyse(s,existing.id);
  }
  return changed;
 }
 const id=crypto.randomUUID(),active=s.sessions.find(x=>!x.endedAt),task=taskForSubmission(s.tasks,s.sessions,input.problemUrl,input.timestamp);
 const attempt:Attempt={...input,id,assistance:'Unknown',taskId:task?.id,sessionId:active&&task&&active.taskId===task.id&&Date.parse(active.startedAt)<=Date.parse(input.timestamp)?active.id:undefined};delete (attempt as Attempt&{code?:string}).code;delete (attempt as Attempt&{statement?:string}).statement;delete (attempt as Attempt&{platformTags?:string[]}).platformTags;delete (attempt as Attempt&{platformRating?:number}).platformRating;
 s.attempts.push(attempt);if(input.code)await attachCode(s,owner,attempt,input.code);
 registerObservedProblem(s,input);
 if(['Accepted','OK'].includes(input.verdict))markSolved(s,task?.id);
 return true;
}
