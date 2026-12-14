import {aiAvailable} from '@/lib/domain/ai-budget.mjs';
import {DeferredAiError} from '@/lib/domain/ai-queue';
import {deferAiJob} from '@/lib/domain/ai-queue';
import {json,body,version,HttpError} from '@/lib/server/http';
import {contestChatKey,isContestChat,threadKey,messageThreadKey,inferHelpIntent,coachingInteraction,coachingExcerptLimit,type CoachContext} from '@/lib/domain/coaching-thread';
import {load,save,Conflict,snapshot} from '@/lib/server/store';
import {publicState} from '@/lib/server/credentials';
import {reply} from '@/lib/server/coach';
import {persistObservation} from '@/lib/server/synchronization';
import {z} from 'zod';
import {attachmentContent,attachmentSchema} from './chat-attachments';
import {geminiErrorMessage,omitGeminiKey,requestGeminiKey} from './session-gemini';
import type {Message,Workspace} from '../domain/types';
import {coachingJobInContext,contextChangedMessage,contextSegmentSchema,conversationReset} from '../domain/conversation-context';
import {contestCoachingSelection,type ContestCoachingSelection} from '../domain/contest-review';
import {resolveContestCoaching,validateContestCoaching} from './contest-review';
type CoachingResult={messageId?:unknown;replyId?:unknown;duplicate?:boolean;pendingReason?:string};
function response(s:Workspace,result:CoachingResult,compact:boolean){
 if(!compact)return json({...publicState(s),coachingResult:result});
 const latest=result.replyId?s.messages.find(m=>m.id===result.replyId):undefined;
 return json({ok:true,text:latest?.text,messageId:result.messageId,replyId:result.replyId,pendingReason:result.pendingReason,conversationId:latest?.conversationId});
}
export async function coachingRequest(r:Request,id:string,compact=false){
 const geminiKey=requestGeminiKey(r);
 const b=z.object({revision:version.optional(),requestId:z.string().guid().optional(),text:z.string().min(1).max(6000),excerpt:z.string().max(coachingExcerptLimit).refine(value=>Boolean(value.trim())).optional(),attachment:attachmentSchema.optional(),conversationId:z.string().max(180).optional(),contextSegmentId:contextSegmentSchema.nullable().optional(),includeContext:z.boolean().optional(),contestReview:contestCoachingSelection.optional(),interactionMode:z.enum(['text','voice']).default('text'),inputSource:z.enum(['typed','dictation','voice']).optional(),context:z.object({problemUrl:z.string().url().max(1000).optional(),title:z.string().max(200).optional(),statement:z.string().max(6000).optional(),code:z.string().max(100000).nullable().optional(),visibleCode:z.string().max(10000).optional(),line:z.number().int().positive().optional(),column:z.number().int().positive().optional(),language:z.string().max(100).optional()}).optional(),intent:z.enum(['auto','discuss','debug','reasoning','complexity','hint','solution','review']),taskId:z.string().optional(),fullSolution:z.boolean().default(false)}).parse(JSON.parse(omitGeminiKey(JSON.stringify(await body(r)),geminiKey)));
 if(r.headers.has('X-Orbit-Owner')&&r.headers.get('X-Orbit-Owner')!==id)throw new Error('The paired workspace changed. Reconnect the extension.');
 if(b.intent==='solution'&&!b.fullSolution)throw new Error('Confirm before revealing a full solution.');
 const intent=b.intent==='auto'?inferHelpIntent(b.text):b.intent;
 if(intent==='solution'&&!b.fullSolution)throw new Error('Confirm before revealing a full solution.');
 const messageId=crypto.randomUUID(),jobId=b.requestId||crypto.randomUUID(),paired=compact||r.headers.has('X-Orbit-Owner');
 const contestThread=b.conversationId&&isContestChat(b.conversationId)?b.conversationId:undefined;
 if(b.contestReview&&(paired||contestThread!==contestChatKey(b.contestReview.id)))throw new HttpError(400,'Choose contest context in its saved conversation.');
 const interaction=coachingInteraction(b);
 let codeKey:string|undefined;
 let s=await load(id),queued=false;
 type Payload=typeof interaction&{text:string;fullSolution:boolean;intent:string;conversationId:string;userMessageId:string;contextSegmentId?:string;textOnly?:boolean;taskId?:string;context?:CoachContext;excerpt?:string;attachment?:Omit<NonNullable<typeof b.attachment>,'data'>;contestReview?:ContestCoachingSelection;contestCoachingMedia?:Message['contestCoachingMedia']};
 let payload!:Payload;
 let contest:Awaited<ReturnType<typeof resolveContestCoaching>>|undefined;
 let filePart:ReturnType<typeof attachmentContent>|undefined;
 for(let retry=0;retry<3;retry++){
  // A saved website conversation keeps its key even when the offered editor
  // source comes from a different problem. Older devices still use their
  // problem-based routing unless the supplied key has an explicit boundary.
  const savedKey=b.conversationId&&(conversationReset(s,b.conversationId)||
   !paired&&s.messages.some(message=>messageThreadKey(message)===b.conversationId));
  const conversationId=contestThread||(savedKey?b.conversationId!:threadKey(b));
  const reset=conversationReset(s,conversationId);
  const textOnly=Boolean(reset&&paired&&b.contextSegmentId===undefined);
  if(!textOnly&&(b.contextSegmentId??null)!==(reset?.id??null))
   return json({code:'conversation_context_changed',error:contextChangedMessage,revision:s.revision,contextReset:reset??null},409);
  if(b.contestReview&&(b.includeContext===false||reset&&b.includeContext!==true))throw new HttpError(400,'Select contest context for this message before sending.');
  const includeContext=!reset||!textOnly&&b.includeContext===true;
  const context=includeContext&&!contestThread?b.context:undefined,taskId=includeContext&&!contestThread?b.taskId:undefined;
  const attachment=textOnly?undefined:b.attachment,excerpt=textOnly?undefined:b.excerpt;
  if(b.contestReview?.includeSource&&(attachment||excerpt))throw new HttpError(400,'Choose either the saved submission or your own attachment.');
  if(attachment&&excerpt)throw new Error('Attach a file or an excerpt.');
  if(attachment&&!s.settings.aiConsent)throw new Error('Enable Orby intelligence before sending a file.');
  filePart=attachment?attachmentContent(attachment):undefined;
  const file=attachment?{id:attachment.id,name:attachment.name,type:attachment.type,size:attachment.size}:undefined;
  const focused=Boolean(file||excerpt);
  const contestCoachingMedia=contestThread?(b.contestReview?.includeSource?'saved-source':file?'attachment':excerpt?'excerpt':undefined):undefined;
  const {code,visibleCode,line,column,...problem}=context||{};
  const savedContext=focused?problem:{...problem,visibleCode,line,column};
  payload={...interaction,text:b.text,excerpt,attachment:file,context:focused&&context?problem:context,
   intent,conversationId,userMessageId:messageId,taskId,fullSolution:b.fullSolution,contextSegmentId:reset?.id,textOnly:textOnly||undefined,contestReview:b.contestReview,contestCoachingMedia};
  const existing=s.jobs.find(j=>j.id===jobId);
  if(existing){
   if(existing.kind!=='coaching'||existing.payload.conversationId!==conversationId||existing.payload.text!==payload.text)throw new Error('This request belongs to a different question.');
   if(!coachingJobInContext(s,existing))return json({code:'conversation_context_changed',error:contextChangedMessage,revision:s.revision,contextReset:reset??null},409);
   const savedContest=existing.payload.contestReview as ContestCoachingSelection|undefined;
   if(savedContest?.id!==b.contestReview?.id||savedContest?.attemptId!==b.contestReview?.attemptId||savedContest?.includeSource!==b.contestReview?.includeSource)throw new HttpError(409,'This request belongs to a different contest selection.');
   const savedFile=existing.payload.attachment as typeof file;
   if((file||savedFile)&&(file?.id!==savedFile?.id||file?.name!==savedFile?.name||file?.type!==savedFile?.type||file?.size!==savedFile?.size||typeof existing.payload.userMessageId!=='string'))throw new Error('This request belongs to a different attachment.');
   if(existing.status==='done'||(existing.status==='running'||!file&&existing.status==='pending')&&Date.parse(existing.nextAt)>Date.now())return response(s,{messageId:existing.payload.userMessageId,replyId:existing.payload.replyId,duplicate:true,pendingReason:existing.error},compact);
  }
  if(b.contestReview&&!s.settings.aiConsent)throw new HttpError(422,'Enable coaching before sharing contest context with Orby.');
  contest=b.contestReview?await resolveContestCoaching(s,b.contestReview):undefined;
  if(s.activeCoachRequest&&Date.parse(s.activeCoachRequest.expiresAt)>Date.now())throw new Error('Orby is answering another question. Your draft is preserved; send it when the response finishes.');
  const revision=s.revision,expiresAt=new Date(Date.now()+120000).toISOString();
  if(existing){
   // A foreground retry can reuse a saved question after a failed response.
   // The saved question still controls the context and routing.
   payload=existing.payload as Payload;
   existing.status='running';
   existing.attempts++;
   existing.nextAt=expiresAt;
   existing.error=undefined;
  }else{
   if(!focused&&code&&!codeKey)codeKey=await snapshot(id,'coach-'+messageId,code);
   s.messages.push({id:messageId,role:'user',...interaction,text:b.text,excerpt,attachment:file,timestamp:new Date().toISOString(),taskId,conversationId,contextSegmentId:reset?.id,contestCoachingMedia,context:context?{...savedContext,codeKey}:undefined,intent,evidenceIds:contest?[contest.evidence.attempt.id]:[],pending:true});
   s.jobs.push({id:jobId,kind:'coaching',payload,status:'running',attempts:1,nextAt:expiresAt});
  }
  s.activeCoachRequest={id:jobId,expiresAt,conversationId};
  try{s=await save(id,s,revision,'Queue coaching request');queued=true;break;}catch(e){if(!(e instanceof Conflict))throw e;s=await load(id);}
 }
 if(!queued)throw new Conflict('Your workspace is busy. Your question remains in the composer; please retry.');
 async function run(onText?: (text:string)=>void,signal?:AbortSignal){
 let beforeReply=structuredClone(s);let replyId:string|undefined;
 const validateClaim=(current:typeof s)=>{
  const job=current.jobs.find(j=>j.id===jobId);
  if(!job||!coachingJobInContext(current,job))throw new Conflict(contextChangedMessage);
  if(current.activeCoachRequest?.id!==jobId||current.activeCoachRequest.expiresAt!==beforeReply.activeCoachRequest?.expiresAt||Date.parse(current.activeCoachRequest.expiresAt)<=Date.now()||job.status!=='running')throw new Conflict('This coaching request was resumed elsewhere. Refresh to see its saved result.');
 };
 try{await reply(s,id,{...payload,filePart,contest},geminiKey,{onText,signal,beforeRequest:async()=>{
  await persistObservation(id,beforeReply,s,'Reserve coaching allowance',undefined,current=>{
   validateClaim(current);
   if(contest&&payload.contestReview&&current.revision!==beforeReply.revision)validateContestCoaching(current,payload.contestReview,contest);
   if(!current.settings.aiConsent)throw new DeferredAiError('Coaching settings changed. Your question remains saved.','setup');
   const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date());
   if(!aiAvailable(current.aiUsage,'coaching',date))throw new DeferredAiError(payload.attachment?'Today’s coaching allowance is used. Retry this attachment tomorrow.':'Today’s coaching allowance is used. Retry tomorrow from your session.','budget');
  });beforeReply=structuredClone(s);
 }});replyId=s.messages.at(-1)?.id;s.jobs.find(j=>j.id===jobId)!.status='done';s.jobs.find(j=>j.id===jobId)!.payload.replyId=replyId;}
 catch(e){const job=s.jobs.find(j=>j.id===jobId)!;if(!deferAiJob(job,e)){job.status='failed';job.error=geminiErrorMessage(e,geminiKey,'Coaching unavailable.');job.nextAt=new Date(Date.now()+3600000).toISOString();}const connection=s.connections.find(c=>c.id==='gemini')!;connection.status='partial';connection.message=job.error||'Your question is saved. Retry from your session.';}
 delete s.activeCoachRequest;
 const pendingReason=s.jobs.find(j=>j.id===jobId)?.error,result=await persistObservation(id,beforeReply,s,'Save coaching response or pending analysis',undefined,validateClaim);
 return response(result,{messageId:payload.userMessageId,replyId,pendingReason},compact);
 }
 // Explicit opt-in keeps already installed extension/worker JSON contracts intact.
 if(compact||r.headers.get('Accept')!=='application/x-ndjson')return run(undefined,r.signal);
 const abort=new AbortController(),encoder=new TextEncoder();let closed=false;
 const stream=new ReadableStream<Uint8Array>({
  async start(controller){
   const emit=(value:unknown)=>{if(!closed)controller.enqueue(encoder.encode(JSON.stringify(value)+'\n'));};
   try{const result=await run(text=>emit({type:'delta',text}),AbortSignal.any([r.signal,abort.signal]));emit({type:'result',data:await result.json()});}
   catch(error){emit({type:'error',code:error instanceof Conflict&&error.message===contextChangedMessage?'conversation_context_changed':undefined,error:error instanceof Conflict?error.message:'We could not confirm the saved answer. Your question may already be saved. Retry the same question to check it safely.'});}
   finally{if(!closed){closed=true;controller.close();}}
  },
  cancel(){closed=true;abort.abort();}
 });
 return new Response(stream,{headers:{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'private, no-store, no-transform','X-Content-Type-Options':'nosniff'}});
}
