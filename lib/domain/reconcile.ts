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
export function reconcile(base:Workspace,observed:Workspace,current:Workspace){const aliases=new Map<string,string>();for(const attempt of observed.attempts){const existing=current.attempts.find(a=>a.provider===attempt.provider&&a.providerId===attempt.providerId);if(existing&&existing.id!==attempt.id)aliases.set(attempt.id,existing.id);}observed=structuredClone(observed);for(const job of observed.jobs)if(typeof job.payload?.attemptId==='string'&&aliases.has(job.payload.attemptId))job.payload.attemptId=aliases.get(job.payload.attemptId);for(const message of observed.messages||[])message.evidenceIds=message.evidenceIds.map(id=>aliases.get(id)||id);const merged=structuredClone(current);for(const kind of lists){if(kind==='searchIndex')continue;const before=new Map(((base[kind]||[]) as any[]).map(x=>[identity(x,kind),x])),after=new Map(((observed[kind]||[]) as any[]).map(x=>[identity(x,kind),x]));const result=((current[kind]||[]) as any[]).filter(x=>after.has(identity(x,kind))||!before.has(identity(x,kind))||!equal(x,before.get(identity(x,kind)))).map(x=>after.has(identity(x,kind))&&before.has(identity(x,kind))?fields(before.get(identity(x,kind)),after.get(identity(x,kind)),x):kind==='attempts'&&after.has(identity(x,kind))?fields({},after.get(identity(x,kind)),x):x);const ids=new Set(result.map(x=>identity(x,kind)));for(const [id,x] of after)if(!ids.has(id)&&!before.has(id)){result.push(structuredClone(x));ids.add(id);}(merged as any)[kind]=result;}
 if(equal(base.activeCoachRequest,current.activeCoachRequest)&&!equal(base.activeCoachRequest,observed.activeCoachRequest)){if(observed.activeCoachRequest)merged.activeCoachRequest=observed.activeCoachRequest;else delete merged.activeCoachRequest;}
 merged.sheetBaselines=fields(base.sheetBaselines,observed.sheetBaselines,current.sheetBaselines);
 merged.aiUsage=mergeAiUsage(base.aiUsage,observed.aiUsage,current.aiUsage);
 return merged;
}
