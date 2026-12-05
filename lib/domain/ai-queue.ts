import type {Job} from './types';
import {today,addDays} from './planning.ts';
export class DeferredAiError extends Error{readonly reason:'setup'|'quota'|'budget';constructor(message:string,reason:'setup'|'quota'|'budget'){super(message);this.reason=reason;}}
// Setup and quota are waiting conditions, not failed analysis attempts.
export function deferAiJob(job:Job,error:unknown,now=new Date()){if(!(error instanceof DeferredAiError))return false;job.attempts=Math.max(0,job.attempts-1);job.status=error.reason==='setup'?'needs_setup':'pending';job.error=error.message;job.nextAt=error.reason==='budget'?new Date(addDays(today(now),1)+'T00:01:00+05:30').toISOString():new Date(now.getTime()+3600000).toISOString();return true;}

// Postgres JSONB can reorder object keys. Reservation checks compare job data,
// not incidental serialization order; arrays and real value changes still matter.
export function sameAiJob(a:Job|undefined,b:Job|undefined){
 const stable=(value:Job|undefined)=>JSON.stringify(value,(_key,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);
 return stable(a)===stable(b);
}
