import {deferAiJob} from '../domain/ai-queue';
import type {Workspace,Job} from '../domain/types';
import {reviewSubmission} from './submission-review';
import {geminiErrorMessage} from './session-gemini';

type AnalysisLifecycle={signal?:AbortSignal;checkpoint?:(job:Job)=>Promise<void>};
export async function runAnalysis(s:Workspace,owner:string,job:Job,geminiKey:string,lifecycle:AnalysisLifecycle={}) {
 lifecycle.signal?.throwIfAborted();
 if(s.activeCoachRequest&&Date.parse(s.activeCoachRequest.expiresAt)>Date.now())return;
 if(!['failed','pending','running','needs_setup'].includes(job.status)||job.attempts>=5||Date.parse(job.nextAt)>Date.now())return;
 try{
  job.attempts++;
  await reviewSubmission(s,owner,String(job.payload.attemptId),geminiKey,{signal:lifecycle.signal,beforeRequest:async()=>{
   lifecycle.signal?.throwIfAborted();job.status='running';
   job.nextAt=new Date(Date.now()+120000).toISOString();
   s.activeCoachRequest={id:job.id,expiresAt:job.nextAt};
   await lifecycle.checkpoint?.(job);
  }});
  job.status='done';job.error=undefined;
 }catch(error){
  if(deferAiJob(job,error))return;
  job.status='failed';job.error=geminiErrorMessage(error,geminiKey,'Editorial generation did not finish.');
  job.nextAt=new Date(Date.now()+Math.min(86400000,2**job.attempts*3600000)).toISOString();
 }finally{if(s.activeCoachRequest?.id===job.id)delete s.activeCoachRequest;}
}
