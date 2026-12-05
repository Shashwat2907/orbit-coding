import {z} from 'zod';
import type {Workspace,Insight,ReviewFeedback,ReviewAction} from './types.ts';
import {attemptTarget} from './attempt-target.ts';
import {problemIdentity} from './problem-history.ts';
export const reviewFeedbackSchema=z.record(z.string(),z.object({version:z.number().int().positive(),sourceVersion:z.string().min(1).max(200),correctionSourceVersion:z.string().max(200).optional(),rating:z.enum(['useful','not_useful']).nullable(),dismissed:z.boolean(),correction:z.string().max(4000),updatedAt:z.string().datetime()}).strict()).superRefine((value,ctx)=>{if(Object.keys(value).length>500||Object.keys(value).some(k=>!k||k.length>240||['__proto__','constructor','prototype'].includes(k)))ctx.addIssue({code:'custom',message:'Invalid or excessive review feedback records.'});});
function hash(value:string){let a=2166136261,b=5381;for(let i=0;i<value.length;i++){a=Math.imul(a^value.charCodeAt(i),16777619);b=Math.imul(b,33)^value.charCodeAt(i);}return value.length+':'+(a>>>0).toString(16)+':'+(b>>>0).toString(16);}
function byId<T extends {id:string}>(values:T[]){return new Map(values.map(v=>[v.id,v]));}
export function reviewContext(s:Workspace){
 const problemsByIdentity=new Map<string,Workspace['problems'][number]>(),peers=new Map<string,Workspace['attempts']>();
 for(const p of s.problems){const key=problemIdentity(p.url);if(!problemsByIdentity.has(key))problemsByIdentity.set(key,p);}
 for(const a of s.attempts){const group=peers.get(a.providerId)||[];group.push(a);peers.set(a.providerId,group);}
 return {attempts:byId(s.attempts),problems:byId(s.problems),tasks:byId(s.tasks),messages:byId(s.messages),development:byId(s.development||[]),problemsByIdentity,peers};
}
type Context=ReturnType<typeof reviewContext>;
export function reviewComparison(s:Workspace,i:Insight,c:Context=reviewContext(s)){
 const analysis=i.id.startsWith('analysis-'),diff=i.id.startsWith('diff-');
 const current=c.attempts.get(analysis?i.id.slice(9):diff?i.id.slice(5):'');
 const previousId=analysis?current?.review?.comparedTo:current?.changeSummary?.comparedTo;
 const previous=previousId?c.attempts.get(previousId):undefined;
 if(!current||!previous||!current.codeKey||!previous.codeKey||!i.evidenceIds.includes(current.id)||!i.evidenceIds.includes(previous.id)||!problemIdentity(current.problemUrl)||problemIdentity(current.problemUrl)!==problemIdentity(previous.problemUrl)||!Number.isFinite(Date.parse(previous.timestamp))||!Number.isFinite(Date.parse(current.timestamp))||Date.parse(previous.timestamp)>=Date.parse(current.timestamp))return undefined;
 if(attemptTarget(current,c.peers.get(current.providerId)||[]).associationWarning||attemptTarget(previous,c.peers.get(previous.providerId)||[]).associationWarning)return undefined;
 return {current,previous};
}
export function reviewChanges(s:Workspace,i:Insight,c:Context=reviewContext(s)){
 const comparison=i.id.startsWith('analysis-')?reviewComparison(s,i,c):undefined,review=comparison?.current.review;
 return review?.grounding?.version===1&&review.grounding.matchedQuotes>0?review.changes:[];
}
export function reviewSourceVersion(s:Workspace,i:Insight,c:Context=reviewContext(s)){
 const changes=reviewChanges(s,i,c);
 return hash(JSON.stringify({id:i.id,title:i.title,body:i.body,action:i.action,uncertainty:i.uncertainty,evidence:i.evidenceIds,...(changes.length?{displayedChanges:changes}:{}),
  attempts:i.evidenceIds.flatMap(id=>{const a=c.attempts.get(id);return a?[[a.id,a.problemUrl,a.verdict,a.codeKey,a.review?.generatedAt]]:[];}),
  tasks:i.evidenceIds.flatMap(id=>{const t=c.tasks.get(id);return t?[[t.id,t.resource,t.status,t.completion]]:[];}),
  messages:i.evidenceIds.flatMap(id=>{const m=c.messages.get(id);return m?[[m.id,m.text,m.context?.problemUrl]]:[];})}));
}
export function reviewActions(s:Workspace,i:Insight,c:Context=reviewContext(s)):ReviewAction[]{
 const actions:ReviewAction[]=[],seen=new Set<string>();const add=(a:ReviewAction)=>{const key=a.kind+':'+a.id;if(!seen.has(key)){actions.push(a);seen.add(key);}};
 const attempts=i.evidenceIds.flatMap(id=>{const a=c.attempts.get(id);return a?[a]:[];}).sort((a,b)=>b.timestamp.localeCompare(a.timestamp));
 for(const original of attempts){const {attempt,associationWarning}=attemptTarget(original,c.peers.get(original.providerId)||[]),previousId=i.id==='diff-'+original.id?attempt.changeSummary?.comparedTo:attempt.review?.comparedTo,previous=previousId&&c.attempts.get(previousId),comparable=previous&&previous.codeKey&&problemIdentity(previous.problemUrl)===problemIdentity(attempt.problemUrl)&&previous.timestamp<attempt.timestamp;
  add({kind:'attempt-view',id:attempt.id,label:associationWarning?'Inspect matching platform attempt':comparable&&attempt.codeKey?'Compare captured attempts':'Inspect captured attempt'});const p=c.problemsByIdentity.get(problemIdentity(attempt.problemUrl));if(p)add({kind:'bookmark',id:p.id,label:'Save '+p.title+' for recall'});if(actions.length>=10)break;
 }
 for(const id of i.evidenceIds){if(actions.length>=10)break;const change=c.development.get(id);if(change)add({kind:'development',id:change.id,label:'Review recorded change in '+change.repo});const p=c.problems.get(id);if(p){add({kind:'problem',id:p.id,label:'Open '+p.title+' journal'});add({kind:'bookmark',id:p.id,label:'Save '+p.title+' for recall'});}const task=c.tasks.get(id);if(task)add({kind:'task',id:task.id,label:'Open '+task.title});const m=c.messages.get(id);if(m){add({kind:'conversation',id:m.id,label:'Revisit the coaching context'});const p=c.problemsByIdentity.get(problemIdentity(m.context?.problemUrl||c.tasks.get(m.taskId||'')?.resource||''));if(p)add({kind:'bookmark',id:p.id,label:'Save '+p.title+' for recall'});}}
 return actions.slice(0,10);
}
export function decorateReview(s:Workspace,i:Insight,c:Context=reviewContext(s)):Insight{
 const sourceVersion=reviewSourceVersion(s,i,c),stored=Object.hasOwn(s.reviewFeedback||{},i.id)?s.reviewFeedback![i.id]:undefined;
 return {...i,sourceVersion,actions:reviewActions(s,i,c),...(stored?{correction:stored.correction,feedback:{...stored,stale:stored.sourceVersion!==sourceVersion,correctionStale:Boolean(stored.correction)&&(stored.correctionSourceVersion||stored.sourceVersion)!==sourceVersion}}:{})};
}
export class ReviewFeedbackError extends Error{status:number;constructor(message:string,status=422){super(message);this.status=status;}}
export function updateReviewFeedback(s:Workspace,input:{id:string;sourceVersion?:string;expectedFeedbackVersion?:number;rating?:ReviewFeedback['rating'];dismissed?:boolean;correction?:string},at=new Date().toISOString()){
 const i=s.insights.find(i=>i.id===input.id);if(!i)throw new ReviewFeedbackError('Finding not found in your workspace.',404);
 const sourceVersion=i.sourceVersion||reviewSourceVersion(s,i),old=Object.hasOwn(s.reviewFeedback||{},i.id)?s.reviewFeedback![i.id]:undefined;
 if(input.sourceVersion&&input.sourceVersion!==sourceVersion)throw new ReviewFeedbackError('This finding changed. Your feedback draft is preserved; refresh and compare before saving.',409);
 if(input.expectedFeedbackVersion!==undefined&&input.expectedFeedbackVersion!==(old?.version||0))throw new ReviewFeedbackError('Feedback changed on another device. Your draft is preserved.',409);
 if(!old&&Object.keys(s.reviewFeedback||{}).length>=500)throw new ReviewFeedbackError('The private feedback limit of 500 findings is reached.');
 const current=old?.sourceVersion===sourceVersion?old:undefined;
 const value:ReviewFeedback={version:(old?.version||0)+1,sourceVersion,correctionSourceVersion:input.correction!==undefined?sourceVersion:old?.correctionSourceVersion||old?.sourceVersion||sourceVersion,rating:input.rating===undefined?current?.rating||null:input.rating,dismissed:input.dismissed??current?.dismissed??false,correction:input.correction??old?.correction??i.correction??'',updatedAt:at};
 s.reviewFeedback={...s.reviewFeedback,[i.id]:value};i.correction=value.correction;i.feedback={...value,stale:false};return value;
}
