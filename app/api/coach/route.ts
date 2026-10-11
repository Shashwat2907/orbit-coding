import {deferAiJob} from '@/lib/domain/ai-queue';
import {endpoint,owner,json,body,version} from '@/lib/server/http';
import {threadKey,inferHelpIntent,threadMessages} from '@/lib/domain/coaching-thread';
import {load,save,Conflict,snapshot,readCode} from '@/lib/server/store';
import {publicState} from '@/lib/server/credentials';
import {reply} from '@/lib/server/coach';
import {persistObservation} from '@/lib/server/synchronization';
import {z} from 'zod';
export async function GET(r:Request){return endpoint(async()=>{const id=await owner(r),s=await load(id),messageId=new URL(r.url).searchParams.get('message'),position=s.messages.findIndex(m=>m.id===messageId);if(position<0)throw new Error('Coaching record not found.');const selected=s.messages[position],context=threadMessages(s.messages,selected.conversationId||threadKey({taskId:selected.taskId}),undefined,true).slice(-16),latest=context.filter(m=>m.role==='user'&&m.context?.problemUrl).at(-1)||selected;return json({selected,context,snapshot:latest.context?{...latest.context,code:latest.context.codeKey?await readCode(id,latest.context.codeKey):undefined}:undefined});});}
export async function POST(r:Request){return endpoint(async()=>{
 const id=await owner(r,true),b=z.object({revision:version.optional(),requestId:z.string().uuid().optional(),text:z.string().min(1).max(6000),conversationId:z.string().max(180).optional(),interactionMode:z.enum(['text','voice']).default('text'),context:z.object({problemUrl:z.string().url().max(1000).optional(),title:z.string().max(200).optional(),statement:z.string().max(6000).optional(),code:z.string().max(100000).nullable().optional(),visibleCode:z.string().max(10000).optional(),line:z.number().int().positive().optional(),column:z.number().int().positive().optional(),language:z.string().max(100).optional()}).optional(),intent:z.enum(['auto','discuss','debug','reasoning','complexity','hint','solution','review']),taskId:z.string().optional(),fullSolution:z.boolean().default(false)}).parse(await body(r));
 if(r.headers.has('X-Orbit-Owner')&&r.headers.get('X-Orbit-Owner')!==id)throw new Error('The paired workspace changed. Reconnect the extension.');
 if(b.intent==='solution'&&!b.fullSolution)throw new Error('Confirm before revealing a full solution.');
 const intent=b.intent==='auto'?inferHelpIntent(b.text):b.intent;if(intent==='solution'&&!b.fullSolution)throw new Error('Confirm before revealing a full solution.');const messageId=crypto.randomUUID(),jobId=b.requestId||crypto.randomUUID(),conversationId=threadKey(b),payload={...b,intent,conversationId,userMessageId:messageId};const {code,...context}=b.context||{};let codeKey:string|undefined;
 let s=await load(id),queued=false;
 for(let retry=0;retry<3;retry++){
  const existing=s.jobs.find(j=>j.id===jobId);if(existing)return json({...publicState(s),coachingResult:{messageId:existing.payload.userMessageId,replyId:existing.payload.replyId,duplicate:true,pendingReason:existing.error}});
  if(s.activeCoachRequest&&Date.parse(s.activeCoachRequest.expiresAt)>Date.now())throw new Error('Orby is answering another question. Your draft is preserved; send it when the response finishes.');
  if(code&&!codeKey)codeKey=await snapshot(id,'coach-'+messageId,code);const revision=s.revision;
  s.messages.push({id:messageId,role:'user',text:b.text,timestamp:new Date().toISOString(),taskId:b.taskId,conversationId,context:b.context?{...context,codeKey}:undefined,intent,evidenceIds:[],pending:true});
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
