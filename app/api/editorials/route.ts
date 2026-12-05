import {z} from 'zod';
import {endpoint,owner,json,body,HttpError} from '@/lib/server/http';
import {load} from '@/lib/server/store';
import {publicState} from '@/lib/server/credentials';
import {queueEditorialRepair} from '@/lib/domain/editorial-quality';
import {problemIdentity} from '@/lib/domain/problem-history';
import {learningAttempt} from '@/lib/domain/learning-evidence';
import {acquireSyncLease,releaseSyncLease,persistObservation} from '@/lib/server/synchronization';
import {DeferredAiError,sameAiJob} from '@/lib/domain/ai-queue';
import {aiAvailable} from '@/lib/domain/ai-budget.mjs';
import {today} from '@/lib/domain/planning';
import {runAnalysis} from '@/lib/server/analysis-jobs';

// Repair one generated draft. This does not run provider/profile/sheet sync,
// replace user editions, reset retry counts or bypass AI allowances. An explicit
// request can retry a failed output now; quota/setup waits remain scheduled.
export async function POST(request:Request){return endpoint(async()=>{
 const user=await owner(request,true),input=z.object({revision:z.number().int().positive().optional(),problemId:z.string().min(1).max(200),attemptId:z.string().min(1).max(200),refresh:z.boolean().optional(),expectedGeneratedAt:z.string().max(100).optional(),feedback:z.string().trim().max(2000).optional()}).strict().parse(await body(request));
 const token=await acquireSyncLease(user);if(!token)throw new HttpError(409,'A background update is running. Your editorial is safe; try again shortly.');
 try{
  let base=await load(user);const state=structuredClone(base),problem=state.problems.find(p=>p.id===input.problemId),attempt=state.attempts.find(a=>a.id===input.attemptId&&learningAttempt(a));
  if(!problem||!attempt||problemIdentity(problem.url)!==problemIdentity(attempt.problemUrl))throw new HttpError(404,'This submission does not belong to this problem.');
  if(!attempt.codeKey)throw new HttpError(422,'Captured source is required to generate a personal editorial.');
  if(input.expectedGeneratedAt!==undefined&&input.expectedGeneratedAt!==(attempt.review?.generatedAt||''))throw new HttpError(409,'The generated draft changed. Refresh this journal before requesting another version.');
  const job=queueEditorialRepair(state,attempt,input.refresh);if(!job)return json(publicState(base));
  if(input.feedback)job.payload.editorialFeedback=input.feedback;
  if(job.status==='failed'&&job.attempts<5)job.nextAt=new Date().toISOString();
  await runAnalysis(state,user,attempt.id,{signal:request.signal,checkpoint:async(kind,reserved)=>{
   await persistObservation(user,base,state,'Reserve editorial generation',token,current=>{
    if(current.activeCoachRequest&&Date.parse(current.activeCoachRequest.expiresAt)>Date.now())throw new DeferredAiError('Interactive coaching is active. Editorial generation will retry.','quota');
    if(!current.settings.aiConsent||JSON.stringify(current._credentials)!==JSON.stringify(base._credentials))throw new DeferredAiError('Coaching settings changed. Reconnect or enable coaching before retrying.','setup');
    if(!aiAvailable(current.aiUsage,kind,today()))throw new DeferredAiError('Daily analysis allowance is used. Editorial generation will resume tomorrow.','budget');
    if(!sameAiJob(base.jobs.find(j=>j.id===reserved.id),current.jobs.find(j=>j.id===reserved.id)))throw new DeferredAiError('This request changed while preparing it. Editorial generation will retry.','quota');
   });
   base=structuredClone(state);
  }});
  return json(publicState(await persistObservation(user,base,state,'Repair generated editorial '+attempt.id,token)));
 }finally{await releaseSyncLease(user,token);}
});}
