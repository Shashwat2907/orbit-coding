import {z} from 'zod';
import {endpoint,owner,json,body,HttpError} from '@/lib/server/http';
import {load} from '@/lib/server/store';
import {publicState} from '@/lib/server/credentials';
import {queueEditorialRepair} from '@/lib/domain/editorial-quality';
import {problemIdentity} from '@/lib/domain/problem-history';
import {learningAttempt} from '@/lib/domain/learning-evidence';
import {acquireSyncLease,releaseSyncLease,persistObservation} from '@/lib/server/synchronization';
import {runAnalysis} from '@/lib/server/analysis-jobs';

// Repair one generated draft. This does not run provider/profile/sheet sync,
// replace user editions, reset retry counts or bypass AI allowances. An explicit
// request can retry a failed output now; quota/setup waits remain scheduled.
export async function POST(request:Request){return endpoint(async()=>{
 const user=await owner(request,true),input=z.object({revision:z.number().int().positive().optional(),problemId:z.string().min(1).max(200),attemptId:z.string().min(1).max(200),refresh:z.boolean().optional(),expectedGeneratedAt:z.string().max(100).optional(),feedback:z.string().trim().max(2000).optional()}).strict().parse(await body(request));
 const token=await acquireSyncLease(user);if(!token)throw new HttpError(409,'A background update is running. Your editorial is safe; try again shortly.');
 try{
  const base=await load(user),state=structuredClone(base),problem=state.problems.find(p=>p.id===input.problemId),attempt=state.attempts.find(a=>a.id===input.attemptId&&learningAttempt(a));
  if(!problem||!attempt||problemIdentity(problem.url)!==problemIdentity(attempt.problemUrl))throw new HttpError(404,'This submission does not belong to this problem.');
  if(!attempt.codeKey)throw new HttpError(422,'Captured source is required to generate a personal editorial.');
  if(input.expectedGeneratedAt!==undefined&&input.expectedGeneratedAt!==(attempt.review?.generatedAt||''))throw new HttpError(409,'The generated draft changed. Refresh this journal before requesting another version.');
  const job=queueEditorialRepair(state,attempt,input.refresh);if(!job)return json(publicState(base));
  if(input.feedback)job.payload.editorialFeedback=input.feedback;
  if(job.status==='failed'&&job.attempts<5)job.nextAt=new Date().toISOString();
  await runAnalysis(state,user,attempt.id);
  return json(publicState(await persistObservation(user,base,state,'Repair generated editorial '+attempt.id)));
 }finally{await releaseSyncLease(user,token);}
});}
