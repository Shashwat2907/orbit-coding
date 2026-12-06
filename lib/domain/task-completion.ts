import {resourceProgress,taskResourceKind} from './resource-learning.ts';
import type {Task,Workspace} from './types.ts';
import {problemIdentity,accepted} from './problem-history.ts';
import {revisionTask} from './revision-lists.ts';
import type {RevisionMethod} from './revision-exercise.ts';
import {applyCalendarRecall,type RecallOutcome} from './practice-schedule.ts';
import {learningAttempt} from './learning-evidence.ts';
export const taskEditRecord=(t:Task)=>({notes:t.notes,evidence:t.evidence,status:t.status,completedSteps:[...(t.completedSteps||[])]});
export function completionEvidence(s:Workspace,t:Task){
 const start=Date.parse(t.date+'T00:00:00+05:30');
 const alreadyUsed=new Set(s.tasks.filter(other=>other.id!==t.id&&['done','independent','assisted'].includes(other.status)).flatMap(other=>other.completion?.evidenceIds||[]));
 const attempts=s.attempts.filter(a=>{
  const at=Date.parse(a.timestamp),session=a.sessionId?s.sessions?.find(s=>s.id===a.sessionId&&s.taskId===t.id):undefined;
  const deliberateEarlyWork=a.taskId===t.id&&session&&Date.parse(session.startedAt)<=at&&(!session.endedAt||Date.parse(session.endedAt)>=at);
  return learningAttempt(a)&&accepted(a)&&!alreadyUsed.has(a.id)&&(!a.taskId||a.taskId===t.id)
   &&(at>=start||deliberateEarlyWork)&&(a.taskId===t.id||problemIdentity(a.problemUrl)===problemIdentity(t.resource));
 });
 const changes=t.track==='dsa'?[]:(s.development||[]).filter(c=>c.taskIds?.includes(t.id)&&Date.parse(c.timestamp)>=start);
 return {attempts,changes,ids:[...attempts.map(a=>a.id),...changes.map(c=>c.id)]};
}
export function confirmTaskCompletion(s:Workspace,t:Task,input:{confirmCriteria?:boolean;assistance?:'Independent'|'Assisted';completionMode?:'captured'|'self_reported';revisionExercise?:{method:RevisionMethod;outcome:RecallOutcome}},at=new Date().toISOString()){
 if(['done','independent','assisted'].includes(t.status))throw new Error('This learning outcome is already completed. Create a revision task for a new attempt.');
 const exercise=input.revisionExercise;
 if(exercise&&(t.track!=='dsa'||!revisionTask(t)||taskResourceKind(t)!=='problem'||input.completionMode!=='self_reported'||
  input.assistance!==(exercise.outcome==='assisted'?'Assisted':'Independent'))){
  throw new Error('Record a matching, self-reported outcome for this calendar recall.');
 }
 if(!input.confirmCriteria)throw new Error('Confirm that you can meet this task’s learning criteria.');
 const prerequisite=s.tasks.find(p=>p.id===t.prerequisite);
 if(t.prerequisite&&(!prerequisite||!['done','independent','assisted'].includes(prerequisite.status)))throw new Error('Complete the prerequisite learning outcome first.');
 if(t.track==='dsa'&&!input.assistance)throw new Error('Record whether this outcome was independent or assisted.');
 if(t.learningUnit){if(taskResourceKind(t)==='problem')throw new Error('A coding task cannot complete through a theory unit.');if(!resourceProgress(t.learningUnit).ready)throw new Error('Mark each lesson studied and save an answer to every recall check first.');if(input.completionMode!=='self_reported')throw new Error('Resource understanding is self-reported. Confirm your explanation explicitly.');}
 const evidence=completionEvidence(s,t);
 if(input.completionMode!=='self_reported'&&!evidence.ids.length)throw new Error('No current evidence is linked. Confirm uncaptured work explicitly, or wait for synchronization.');
 t.status=t.track==='web'?'done':input.assistance==='Assisted'?'assisted':'independent';
 t.completion={...(t.learningUnit?{resourceVersion:t.learningUnit.version}:{}),at,evidenceIds:t.learningUnit||exercise?[]:evidence.ids,source:input.completionMode==='self_reported'?'self_reported':'captured_and_confirmed',assistance:input.assistance||'Unknown',...(exercise?{revisionExercise:exercise}:{})};
 applyCalendarRecall(s,t,new Date(at));
 return t;
}
