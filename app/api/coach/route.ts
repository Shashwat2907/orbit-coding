import {deferAiJob} from '@/lib/domain/ai-queue';
import {endpoint,owner,json,body,version} from '@/lib/server/http';
import {load,save,Conflict} from '@/lib/server/store';
import {publicState} from '@/lib/server/credentials';
import {reply} from '@/lib/server/coach';
import {persistObservation} from '@/lib/server/synchronization';
import {z} from 'zod';
export async function GET(r:Request){return endpoint(async()=>{const id=await owner(r),s=await load(id),messageId=new URL(r.url).searchParams.get('message'),position=s.messages.findIndex(m=>m.id===messageId);if(position<0)throw new Error('Coaching record not found.');const selected=s.messages[position],context=s.messages.slice(Math.max(0,position-1),position+2).filter(m=>m.taskId===selected.taskId);return json({selected,context});});}
export async function POST(r:Request){return endpoint(async()=>{
 const id=await owner(r,true),b=z.object({revision:version,requestId:z.string().uuid().optional(),text:z.string().min(1).max(6000),intent:z.enum(['discuss','debug','reasoning','complexity','hint','solution','review']),taskId:z.string().optional(),fullSolution:z.boolean().default(false)}).parse(await body(r));
 if(r.headers.has('X-Orbit-Owner')&&r.headers.get('X-Orbit-Owner')!==id)throw new Error('The paired workspace changed. Reconnect the extension.');
 if(b.intent==='solution'&&!b.fullSolution)throw new Error('Confirm before revealing a full solution.');
 const messageId=crypto.randomUUID(),jobId=b.requestId||crypto.randomUUID(),payload={...b,userMessageId:messageId};
 let s=await load(id),queued=false;
 for(let retry=0;retry<3;retry++){
  const existing=s.jobs.find(j=>j.id===jobId);if(existing)return json({...publicState(s),coachingResult:{messageId:existing.payload.userMessageId,replyId:existing.payload.replyId,duplicate:true,pendingReason:existing.error}});
  if(s.activeCoachRequest&&Date.parse(s.activeCoachRequest.expiresAt)>Date.now())throw new Error('Orby is answering another question. Your draft is preserved; send it when the response finishes.');
  const revision=s.revision;
  s.messages.push({id:messageId,role:'user',text:b.text,timestamp:new Date().toISOString(),taskId:b.taskId,intent:b.intent,evidenceIds:[],pending:true});
  s.jobs.push({id:jobId,kind:'coaching',payload,status:'running',attempts:1,nextAt:new Date(Date.now()+120000).toISOString()});
  s.activeCoachRequest={id:jobId,expiresAt:new Date(Date.now()+120000).toISOString()};
  try{s=await save(id,s,revision,'Queue coaching request');queued=true;break;}catch(e){if(!(e instanceof Conflict))throw e;s=await load(id);}
 }
 if(!queued)throw new Conflict('Your workspace is busy. Your question remains in the composer; please retry.');
 const beforeReply=structuredClone(s);let replyId:string|undefined;
 try{await reply(s,id,payload);replyId=s.messages.at(-1)?.id;s.jobs.find(j=>j.id===jobId)!.status='done';s.jobs.find(j=>j.id===jobId)!.payload.replyId=replyId;}
 catch(e){const job=s.jobs.find(j=>j.id===jobId)!;if(!deferAiJob(job,e)){job.status='failed';job.error=e instanceof Error?e.message:'Coaching unavailable';job.nextAt=new Date(Date.now()+3600000).toISOString();}const connection=s.connections.find(c=>c.id==='gemini')!;connection.status='partial';connection.message=job.error||'Coaching is queued.';}
 delete s.activeCoachRequest;
 const pendingReason=s.jobs.find(j=>j.id===jobId)?.error,result=await persistObservation(id,beforeReply,s,'Save coaching response or pending analysis');
 return json({...publicState(result),coachingResult:{messageId,replyId,pendingReason}});
});}
