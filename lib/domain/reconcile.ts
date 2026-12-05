import {problemIdentity} from './problem-history.ts';
import type {Workspace} from './types';
import {mergeAiUsage} from './ai-budget.mjs';
// A three-way merge for observed work. User edits made during provider requests win conflicts.
const lists=['development','tasks','problems','checks','attempts','sessions','messages','insights','proposals','jobs','connections','studyBlocks','audit','notifications','searchIndex'] as const;
// JSONB may reorder object keys. Real edits still win, but serialization order
// must not make a saved request look like a concurrent user change.
const stable=(value:unknown)=>JSON.stringify(value,(_key,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);
const equal=(a:unknown,b:unknown)=>stable(a)===stable(b);
const identity=(v:any,kind?:string)=>kind==='attempts'?v.provider+':'+v.providerId:String(v.id||v.endpoint);
function fields(base:any,observed:any,current:any){const result={...current};for(const key of new Set([...Object.keys(base||{}),...Object.keys(observed||{})]))if(!equal(base?.[key],observed?.[key])&&equal(current?.[key],base?.[key])){if(observed?.[key]===undefined)delete result[key];else result[key]=structuredClone(observed[key]);}return result;}
export function reconcile(base:Workspace,observed:Workspace,current:Workspace){const aliases=new Map<string,string>();for(const attempt of observed.attempts){const existing=current.attempts.find(a=>a.provider===attempt.provider&&a.providerId===attempt.providerId);if(existing&&existing.id!==attempt.id)aliases.set(attempt.id,existing.id);}observed=structuredClone(observed);for(const job of observed.jobs)if(typeof job.payload?.attemptId==='string'&&aliases.has(job.payload.attemptId))job.payload.attemptId=aliases.get(job.payload.attemptId);for(const message of observed.messages||[])message.evidenceIds=message.evidenceIds.map(id=>aliases.get(id)||id);
 // A list import can add a problem while a provider fetch is in flight.
 // Merge the observation into the imported ID so bookmarks keep their link.
 const importedIds=new Set((current.revisionLists||[]).flatMap(list=>list.practiceImport?.createdProblemIds||[]));
 const importedProblems=new Map((current.problems||[]).filter(p=>p.url&&importedIds.has(p.id)).map(p=>[problemIdentity(p.url),p]));
 const baseProblems=base.problems||[],baseIds=new Set(baseProblems.map(p=>p.id));
 const mergeProblems=[...baseProblems];
 for(const problem of observed.problems||[]){
  if(!problem.url||baseIds.has(problem.id))continue;
  const existing=importedProblems.get(problemIdentity(problem.url));
  if(!existing||existing.id===problem.id||baseIds.has(existing.id))continue;
  const preserved=structuredClone(existing);
  if(problem.lastSolved&&(!preserved.lastSolved||problem.lastSolved>preserved.lastSolved))preserved.lastSolved=problem.lastSolved;
  for(const field of ['platformTags','platformRating','platformDifficulty','platformMetadata','statement','statementCapturedAt'] as const){
   if(preserved[field]===undefined&&problem[field]!==undefined)Object.assign(preserved,{[field]:problem[field]});
  }
  Object.assign(problem,preserved);
  mergeProblems.push(existing);
 }
 if(mergeProblems.length!==baseProblems.length)base={...base,problems:mergeProblems};
 // Undo may run during a fetch. Preserve a problem when that fetch actually
 // brings in a new attempt for it, even if the imported bookmark is gone.
 const removedImports=new Set((base.revisionLists||[]).flatMap(list=>list.practiceImport?.createdProblemIds||[]));
 const currentIds=new Set((current.problems||[]).map(p=>p.id));
 const removed=baseProblems.filter(problem=>removedImports.has(problem.id)&&!currentIds.has(problem.id));
 if(removed.length){
  const beforeAttempts=new Set(base.attempts.map(attempt=>identity(attempt,'attempts')));
  const incoming=new Set(observed.attempts.filter(attempt=>!beforeAttempts.has(identity(attempt,'attempts'))).map(attempt=>problemIdentity(attempt.problemUrl)));
  const recovered=new Set(removed.filter(problem=>incoming.has(problemIdentity(problem.url))).map(problem=>problem.id));
  if(recovered.size)base={...base,problems:(base.problems||[]).filter(problem=>!recovered.has(problem.id))};
 }
 const merged=structuredClone(current);for(const kind of lists){if(kind==='searchIndex')continue;const before=new Map(((base[kind]||[]) as any[]).map(x=>[identity(x,kind),x])),after=new Map(((observed[kind]||[]) as any[]).map(x=>[identity(x,kind),x]));const result=((current[kind]||[]) as any[]).filter(x=>after.has(identity(x,kind))||!before.has(identity(x,kind))||!equal(x,before.get(identity(x,kind)))).map(x=>after.has(identity(x,kind))&&before.has(identity(x,kind))?fields(before.get(identity(x,kind)),after.get(identity(x,kind)),x):kind==='attempts'&&after.has(identity(x,kind))?fields({},after.get(identity(x,kind)),x):x);const ids=new Set(result.map(x=>identity(x,kind)));for(const [id,x] of after)if(!ids.has(id)&&!before.has(id)){result.push(structuredClone(x));ids.add(id);}(merged as any)[kind]=result;}
 if(equal(base.activeCoachRequest,current.activeCoachRequest)&&!equal(base.activeCoachRequest,observed.activeCoachRequest)){if(observed.activeCoachRequest)merged.activeCoachRequest=observed.activeCoachRequest;else delete merged.activeCoachRequest;}
 merged.sheetBaselines=fields(base.sheetBaselines,observed.sheetBaselines,current.sheetBaselines);
 merged.aiUsage=mergeAiUsage(base.aiUsage,observed.aiUsage,current.aiUsage);
 return merged;
}
