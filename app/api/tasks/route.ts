import {endpoint,owner,json,body,version,HttpError} from '@/lib/server/http';
import {load,save} from '@/lib/server/store';
import {publicState} from '@/lib/server/credentials';
import {z} from 'zod';
import {confirmTaskCompletion,completionEvidence} from '@/lib/domain/task-completion';
import {revisionMethods} from '@/lib/domain/revision-exercise';
import {recallOutcomes} from '@/lib/domain/practice-schedule';
import {finishTaskSession} from '@/lib/domain/session-finish';

export async function PATCH(r:Request){return endpoint(async()=>{
 const id=await owner(r,true),b=z.object({revision:version,id:z.string(),status:z.enum(['not_started','in_progress','solved','assisted','independent','done','blocked','deferred']).optional(),notes:z.string().max(10000).optional(),evidence:z.string().max(2000).optional(),completedSteps:z.array(z.number().int().nonnegative()).optional(),confirmOutcome:z.boolean().optional(),confirmCriteria:z.boolean().optional(),assistance:z.enum(['Independent','Assisted']).optional(),revisionExercise:z.object({method:z.enum(revisionMethods),outcome:z.enum(recallOutcomes)}).strict().optional(),completionMode:z.enum(['captured','self_reported']).optional(),expectedSessionId:z.string().min(1).max(200).nullable().optional(),closingReflection:z.string().max(4000).optional(),expectedLearningVersion:z.number().int().positive().nullable().optional(),expectedRecord:z.object({notes:z.string(),evidence:z.string(),status:z.string(),completedSteps:z.array(z.number())}).optional()}).parse(await body(r)),s=await load(id),t=s.tasks.find(t=>t.id===b.id);
 if(!t)throw new Error('Task not found.');
 if(t.track==='web')throw new HttpError(410,'Archived development tasks are read-only.');
 if(b.expectedRecord&&JSON.stringify(b.expectedRecord)!==JSON.stringify({notes:t.notes,evidence:t.evidence,status:t.status,completedSteps:t.completedSteps||[]}))throw new Error('This task changed while you were editing. Your draft is still open; compare the current task before saving.');
 if(b.status&&['done','independent','assisted'].includes(b.status)&&!b.confirmOutcome)throw new Error('Confirm this task’s learning outcome first.');
 const completing=b.confirmOutcome&&b.status&&['done','independent','assisted'].includes(b.status),sessions=s.sessions.filter(session=>session.taskId===t.id&&!session.endedAt);
 if(b.revisionExercise&&!completing)throw new HttpError(422,'Confirm a calendar recall outcome first.');
 if(completing){
  if(sessions.length>1)throw new HttpError(409,'More than one focus session is open for this task. Finish them before confirming completion.');
  if((b.expectedSessionId!==undefined&&b.expectedSessionId!==(sessions[0]?.id??null))||(sessions.length&&b.expectedSessionId===undefined))throw new HttpError(409,'This focus session changed. Reopen the task and review its current timer before completing it. Your draft has not been saved.');
  if(b.closingReflection?.trim()&&!sessions.length)throw new HttpError(409,'The focus session is already closed. Keep your reflection in task notes before completing it.');
  if(t.learningUnit&&b.expectedLearningVersion!==t.learningUnit.version)throw new HttpError(409,'This learning unit changed. Review the saved lessons and answers before confirming completion.');
  confirmTaskCompletion(s,t,b);
 }else if(b.status)t.status=b.status;
 if(b.notes!==undefined)t.notes=b.notes;
 if(b.evidence!==undefined)t.evidence=b.evidence;
 if(b.completedSteps)t.completedSteps=b.completedSteps;
 const now=new Date().toISOString();
 if(completing&&sessions[0])finishTaskSession(s,sessions[0],now,{assistance:b.assistance,reflection:b.closingReflection});
 t.updatedAt=now;
 return json(publicState(await save(id,s,b.revision,'Update task '+t.id)));
});}

export async function GET(r:Request){return endpoint(async()=>{const id=await owner(r),taskId=z.string().min(1).max(200).parse(new URL(r.url).searchParams.get('id')),state=await load(id),task=state.tasks.find(t=>t.id===taskId);if(!task)throw new HttpError(404,'Task not found.');return json({taskId,revision:state.revision,evidence:completionEvidence(state,task)});});}
