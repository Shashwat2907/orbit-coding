import {aiAvailable} from '@/lib/domain/ai-budget.mjs';
import {DeferredAiError} from '@/lib/domain/ai-queue';
import {deferAiJob} from '@/lib/domain/ai-queue';
import {json,body,version} from '@/lib/server/http';
import {threadKey,inferHelpIntent,coachingInteraction,coachingExcerptLimit} from '@/lib/domain/coaching-thread';
import {load,save,Conflict,snapshot} from '@/lib/server/store';
import {publicState} from '@/lib/server/credentials';
import {reply} from '@/lib/server/coach';
import {persistObservation} from '@/lib/server/synchronization';
import {z} from 'zod';
import {attachmentContent,attachmentSchema} from './chat-attachments';
import type {Workspace} from '../domain/types';
type CoachingResult={messageId?:unknown;replyId?:unknown;duplicate?:boolean;pendingReason?:string};
function response(s:Workspace,result:CoachingResult,compact:boolean){
 if(!compact)return json({...publicState(s),coachingResult:result});
 const latest=result.replyId?s.messages.find(m=>m.id===result.replyId):undefined;
 return json({ok:true,text:latest?.text,messageId:result.messageId,replyId:result.replyId,pendingReason:result.pendingReason,conversationId:latest?.conversationId});
}
export async function coachingRequest(r:Request,id:string,compact=false){
 const b=z.object({revision:version.optional(),requestId:z.string().guid().optional(),text:z.string().min(1).max(6000),excerpt:z.string().max(coachingExcerptLimit).refine(value=>Boolean(value.trim())).optional(),attachment:attachmentSchema.optional(),conversationId:z.string().max(180).optional(),interactionMode:z.enum(['text','voice']).default('text'),inputSource:z.enum(['typed','dictation','voice']).optional(),context:z.object({problemUrl:z.string().url().max(1000).optional(),title:z.string().max(200).optional(),statement:z.string().max(6000).optional(),code:z.string().max(100000).nullable().optional(),visibleCode:z.string().max(10000).optional(),line:z.number().int().positive().optional(),column:z.number().int().positive().optional(),language:z.string().max(100).optional()}).optional(),intent:z.enum(['auto','discuss','debug','reasoning','complexity','hint','solution','review']),taskId:z.string().optional(),fullSolution:z.boolean().default(false)}).parse(await body(r));
 if(r.headers.has('X-Orbit-Owner')&&r.headers.get('X-Orbit-Owner')!==id)throw new Error('The paired workspace changed. Reconnect the extension.');
 if(b.intent==='solution'&&!b.fullSolution)throw new Error('Confirm before revealing a full solution.');
 const intent=b.intent==='auto'?inferHelpIntent(b.text):b.intent;if(intent==='solution'&&!b.fullSolution)throw new Error('Confirm before revealing a full solution.');const messageId=crypto.randomUUID(),jobId=b.requestId||crypto.randomUUID(),conversationId=threadKey(b);
 const {attachment,...request}=b;
 if(attachment&&b.excerpt)throw new Error('Attach a file or an excerpt.');
 const filePart=attachment?attachmentContent(attachment):undefined;
 const file=attachment?{id:attachment.id,name:attachment.name,type:attachment.type,size:attachment.size}:undefined;
 const focused=Boolean(file||b.excerpt);
 const {code,visibleCode,line,column,...problem}=b.context||{};
 const context=focused?problem:{...problem,visibleCode,line,column};
 const payload={...request,attachment:file,context:focused&&b.context?problem:b.context,...coachingInteraction(b),intent,conversationId,userMessageId:messageId};
 let codeKey:string|undefined;
 let s=await load(id),queued=false;
 if(file&&!s.settings.aiConsent)throw new Error('Enable Orby intelligence before sending a file.');
 for(let retry=0;retry<3;retry++){
  const existing=s.jobs.find(j=>j.id===jobId);
  if(existing){
   const savedFile=existing.payload.attachment as typeof file;
   if((file||savedFile)&&(file?.id!==savedFile?.id||file?.name!==savedFile?.name||file?.type!==savedFile?.type||file?.size!==savedFile?.size||existing.payload.text!==payload.text||existing.payload.conversationId!==payload.conversationId||typeof existing.payload.userMessageId!=='string'))throw new Error('This request belongs to a different attachment.');
   if(!file||existing.status==='done')return response(s,{messageId:existing.payload.userMessageId,replyId:existing.payload.replyId,duplicate:true,pendingReason:existing.error},compact);
  }
  if(s.activeCoachRequest&&Date.parse(s.activeCoachRequest.expiresAt)>Date.now())throw new Error('Orby is answering another question. Your draft is preserved; send it when the response finishes.');
  const revision=s.revision;
  if(existing){
   payload.userMessageId=String(existing.payload.userMessageId);
   existing.status='running';
   existing.attempts++;
   existing.nextAt=new Date(Date.now()+120000).toISOString();
   existing.error=undefined;
  }else{
   if(!focused&&code&&!codeKey)codeKey=await snapshot(id,'coach-'+messageId,code);
   s.messages.push({id:messageId,role:'user',inputSource:payload.inputSource,interactionMode:payload.interactionMode,text:b.text,excerpt:b.excerpt,attachment:file,timestamp:new Date().toISOString(),taskId:b.taskId,conversationId,context:b.context?{...context,codeKey}:undefined,intent,evidenceIds:[],pending:true});
   s.jobs.push({id:jobId,kind:'coaching',payload,status:'running',attempts:1,nextAt:new Date(Date.now()+120000).toISOString()});
  }
  s.activeCoachRequest={id:jobId,expiresAt:new Date(Date.now()+120000).toISOString()};
  try{s=await save(id,s,revision,'Queue coaching request');queued=true;break;}catch(e){if(!(e instanceof Conflict))throw e;s=await load(id);}
 }
 if(!queued)throw new Conflict('Your workspace is busy. Your question remains in the composer; please retry.');
 async function run(onText?: (text:string)=>void,signal?:AbortSignal){
 let beforeReply=structuredClone(s);let replyId:string|undefined;
 const validateClaim=(current:typeof s)=>{if(current.activeCoachRequest?.id!==jobId||Date.parse(current.activeCoachRequest.expiresAt)<=Date.now()||current.jobs.find(j=>j.id===jobId)?.status!=='running')throw new Conflict('This coaching request was resumed elsewhere. Refresh to see its saved result.');};
 try{await reply(s,id,{...payload,filePart},{onText,signal,beforeRequest:async()=>{
  await persistObservation(id,beforeReply,s,'Reserve coaching allowance',undefined,current=>{
   validateClaim(current);
   if(!current.settings.aiConsent||JSON.stringify(current._credentials)!==JSON.stringify(beforeReply._credentials))throw new DeferredAiError('Coaching settings changed. Your question remains saved.','setup');
   const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date());
   if(!aiAvailable(current.aiUsage,'coaching',date))throw new DeferredAiError(file?'Today’s coaching allowance is used. Retry this attachment tomorrow.':'Today’s coaching allowance is used. Your question remains queued.','budget');
  });beforeReply=structuredClone(s);
 }});replyId=s.messages.at(-1)?.id;s.jobs.find(j=>j.id===jobId)!.status='done';s.jobs.find(j=>j.id===jobId)!.payload.replyId=replyId;}
 catch(e){const job=s.jobs.find(j=>j.id===jobId)!;if(!deferAiJob(job,e)){job.status='failed';job.error=e instanceof Error?e.message:'Coaching unavailable';job.nextAt=new Date(Date.now()+3600000).toISOString();}const connection=s.connections.find(c=>c.id==='gemini')!;connection.status='partial';connection.message=job.error||'Coaching is queued.';}
 delete s.activeCoachRequest;
 const pendingReason=s.jobs.find(j=>j.id===jobId)?.error,result=await persistObservation(id,beforeReply,s,'Save coaching response or pending analysis',undefined,validateClaim);
 return response(result,{messageId:payload.userMessageId,replyId,pendingReason},compact);
 }
 // Explicit opt-in keeps already installed extension/worker JSON contracts intact.
 if(compact||r.headers.get('Accept')!=='application/x-ndjson')return run();
 const abort=new AbortController(),encoder=new TextEncoder();let closed=false;
 const stream=new ReadableStream<Uint8Array>({
  async start(controller){
   const emit=(value:unknown)=>{if(!closed)controller.enqueue(encoder.encode(JSON.stringify(value)+'\n'));};
   try{const result=await run(text=>emit({type:'delta',text}),AbortSignal.any([r.signal,abort.signal]));emit({type:'result',data:await result.json()});}
   catch{emit({type:'error',error:'We could not confirm the saved answer. Your question may already be saved. Retry the same question to check it safely.'});}
   finally{if(!closed){closed=true;controller.close();}}
  },
  cancel(){closed=true;abort.abort();}
 });
 return new Response(stream,{headers:{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'private, no-store, no-transform','X-Content-Type-Options':'nosniff'}});
}
