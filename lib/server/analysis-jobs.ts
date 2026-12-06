import {learningAttempt} from '../domain/learning-evidence';
import {deferAiJob} from '../domain/ai-queue';
import {reviewSubmission} from './submission-review';
import type {Workspace,Job} from '../domain/types';
import {reply,type CoachingInput} from './coach';
import {coachingJobInContext,coachingJobThread,olderQuestionMessage} from '../domain/conversation-context';
export type AnalysisLifecycle={signal?:AbortSignal;onCoaching?:(job:Job)=>void;checkpoint?:(kind:'analysis'|'coaching',job:Job)=>Promise<void>};
function releaseClaim(s:Workspace,id:string) {if(s.activeCoachRequest?.id===id)delete s.activeCoachRequest;}
export async function runAnalysis(s:Workspace,owner:string,attemptId?:string,lifecycle:AnalysisLifecycle={}) {
  lifecycle.signal?.throwIfAborted();
  if(s.activeCoachRequest&&Date.parse(s.activeCoachRequest.expiresAt)>Date.now())return false;
  delete s.activeCoachRequest;
  for(const job of s.jobs){
    if(job.kind==='coaching'&&job.status!=='done'&&!coachingJobInContext(s,job)){
      job.status='conflict';job.error=olderQuestionMessage;
    }else if(job.status==='running'&&Date.parse(job.nextAt)<=Date.now()&&job.attempts>=5){
      job.status='failed';job.error='Background request was interrupted repeatedly. Review it before retrying.';
    }
  }
  const due=(j:Job)=>['failed','pending','running','needs_setup'].includes(j.status)&&j.attempts<5&&Date.parse(j.nextAt)<=Date.now();
  const coaching=attemptId?undefined:s.jobs.find(j=>j.kind==='coaching'&&!j.payload.attachment&&due(j));
  const job=coaching||s.jobs.find(j=>j.kind==='analysis'&&(!attemptId||j.payload.attemptId===attemptId)&&due(j));
  if(!job)return false;
  if(coaching)lifecycle.onCoaching?.(job);
  const kind=coaching?'coaching':'analysis';
  const beforeRequest=lifecycle.checkpoint?async()=>{
    lifecycle.signal?.throwIfAborted();job.status='running';
    // The persisted claim lets restart recovery wait for an interrupted request.
    job.nextAt=new Date(Date.now()+120000).toISOString();
    s.activeCoachRequest={id:job.id,expiresAt:job.nextAt,conversationId:coaching?coachingJobThread(s,job):undefined};
    await lifecycle.checkpoint!(kind,job);
  }:undefined;
  try {
    const record=s.attempts.find(a=>a.id===job.payload.attemptId);
    if(!coaching&&record&&!learningAttempt(record)){job.status='done';return true;}
    job.attempts++;
    if(coaching) {
      await reply(s,owner,job.payload as CoachingInput,{signal:lifecycle.signal,beforeRequest});
      job.payload.replyId=s.messages.at(-1)?.id;
    }else await reviewSubmission(s,owner,String(job.payload.attemptId),{signal:lifecycle.signal,beforeRequest});
    job.status='done';job.error=undefined;
  }catch(error) {
    lifecycle.signal?.throwIfAborted();
    if(deferAiJob(job,error))return false;
    job.status='failed';job.error=error instanceof Error?error.message:'Background request failed.';
    job.nextAt=new Date(Date.now()+Math.min(86400000,2**job.attempts*3600000)).toISOString();
    return false;
  }finally {releaseClaim(s,job.id);}
  return true;
}
