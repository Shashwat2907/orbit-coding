'use client';
import {useRef,useState} from 'react';
import {ArrowUpRight} from 'lucide-react';
import {revisionExercises,revisionMethods,type RevisionMethod} from '@/lib/domain/revision-exercise';
import {practiceReview,recallLabels,recallOutcomes,type RecallOutcome} from '@/lib/domain/practice-schedule';
import {complete,today} from '@/lib/domain/planning';
import {resourceUrl} from '@/lib/domain/resource-learning';
import {problemIdentity} from '@/lib/domain/problem-history';
import {taskEditRecord} from '@/lib/domain/task-completion';
import type {Problem,Workspace} from '@/lib/domain/types';
import Dialog from './Dialog';
import {reviewDate} from './PracticeReviewControls';

type Props={
 problem:Problem;workspace:Workspace;calendarTaskId?:string;busy:boolean;
 mutate:(path:string,payload:Record<string,unknown>,method?:string)=>Promise<Workspace|null|undefined>;
 onClose:()=>void;openCalendar:(id:string)=>void;openJournal:()=>void;pickNext:()=>void;
};

export default function RevisionExerciseDialog({problem,workspace,calendarTaskId,busy,mutate,onClose,openCalendar,openJournal,pickNext}:Props){
 const review=practiceReview(workspace,problem);
 const [method,setMethod]=useState<RevisionMethod>('explain'),[reflection,setReflection]=useState(''),[checking,setChecking]=useState(false);
 const [saving,setSaving]=useState(false),[error,setError]=useState(''),[pendingExit,setPendingExit]=useState<(()=>void)|null>(null),[usedReference,setUsedReference]=useState(false);
 const [outcomeSaved,setOutcomeSaved]=useState<RecallOutcome|null>(null);
 const request=useRef<{version:number;outcome:RecallOutcome;method:RevisionMethod;id:string}|null>(null),pending=useRef(false);
 const exercise=revisionExercises[method];
 const last=review?.lastRecall;
 const task=calendarTaskId?workspace.tasks.find(item=>item.id===calendarTaskId&&problemIdentity(item.resource)===problemIdentity(problem.url)):undefined;
 const reference=resourceUrl.safeParse(problem.url);
 const reviewedToday=last&&today(new Date(last.at))===today();
 const completed=Boolean(outcomeSaved||(!calendarTaskId&&reviewedToday)||(task&&complete(task)));
 const active=calendarTaskId?Boolean(task):Boolean(review&&!review.paused);
 const focus=task&&workspace.sessions.find(session=>session.taskId===task.id&&!session.endedAt);

 function mayLeave(action:()=>void=onClose){
  if(pending.current)return false;
  if(!completed&&reflection.trim()){setPendingExit(()=>action);return false;}
  return true;
 }
 async function record(outcome:RecallOutcome){
  if(pending.current||busy||!active||!checking||completed||focus||(!task&&!review))return;
  const version=review?.version??0;
  if(!request.current||request.current.version!==version||request.current.outcome!==outcome||request.current.method!==method){
   request.current={version,outcome,method,id:crypto.randomUUID()};
  }
  pending.current=true;setSaving(true);setError('');
  try{
   const saved=task?await mutate('tasks',{
    id:task.id,status:outcome==='assisted'?'assisted':'independent',assistance:outcome==='assisted'?'Assisted':'Independent',
    confirmOutcome:true,confirmCriteria:true,completionMode:'self_reported',expectedSessionId:null,
    expectedRecord:taskEditRecord(task),revisionExercise:{method,outcome},
   },'PATCH'):await mutate('practice-review',{action:'recall',problemId:problem.id,expectedVersion:request.current.version,
    operationId:request.current.id,outcome,method});
   if(!saved){setError('The outcome could not be confirmed. Your exercise is still here.');return;}
   setOutcomeSaved(outcome);setReflection('');request.current=null;
  }catch{setError('The outcome could not be confirmed. Your exercise is still here.');}
  finally{pending.current=false;setSaving(false);}
 }

 return <Dialog title={'Revise · '+problem.title} onClose={onClose} beforeClose={()=>mayLeave()}>
  <div className="revision-exercise">
   {pendingExit&&<div className="unsaved-note-guard" role="alert">
    <p>Leave this exercise? The text you wrote here will be discarded.</p>
    <div className="practice-actions"><button className="button secondary" onClick={()=>setPendingExit(null)}>Keep revising</button>
    <button className="button secondary" onClick={pendingExit}>Leave exercise</button></div>
   </div>}
   {!active?<><p>This problem is outside your active revision schedule.</p><button className="button secondary" onClick={openJournal}>Open problem journal</button></>:completed?<>
    <p role="status">{outcomeSaved?'Recall saved · '+recallLabels[outcomeSaved]:task?'This calendar recall is complete.':last?'Recall saved · '+recallLabels[last.outcome]:'Recall saved.'}</p>
    {review&&!review.paused&&<p className="quiet-note">Next revision · {reviewDate(review.pinnedDay??review.due)}</p>}
    <div className="practice-actions"><button className="button primary" onClick={pickNext}>Pick another problem</button>
    <button className="button secondary" onClick={openJournal}>Open problem journal</button></div>
   </>:<>
    <fieldset className="revision-exercise-method"><legend>How do you want to revise?</legend>
     {revisionMethods.map(choice=><label key={choice}><input type="radio" name="revision-method" checked={method===choice}
      disabled={saving} onChange={()=>{setMethod(choice);setChecking(false);setError('');}}/>{revisionExercises[choice].title}</label>)}
    </fieldset>
    <p role="status">{exercise.prompt}</p>
    <label>Scratchpad <small>Optional · stays in this exercise</small>
     <textarea rows={4} maxLength={4000} value={reflection} onChange={event=>setReflection(event.target.value)} disabled={saving}/>
    </label>
    {!checking?<div className="practice-actions"><button className="button primary" onClick={()=>setChecking(true)}>Check my recall</button>
     <button className="text-button" onClick={()=>{if(mayLeave())onClose();}}>Maybe later</button></div>:<>
      <p role="status">{exercise.check}</p>
      {reference.success&&<a className="text-button revision-reference" href={reference.data} target="_blank" rel="noreferrer" onClick={()=>setUsedReference(true)}>Reopen original problem <ArrowUpRight size={15}/></a>}
      {task&&focus?<div className="practice-actions">
        <p className="quiet-note">A focus session is open. Use the calendar task to save its reflection and close the timer.</p>
        <button className="button secondary" onClick={()=>{const exit=()=>openCalendar(task.id);if(mayLeave(exit))exit();}}>Open calendar task</button>
       </div>:<fieldset className="revision-exercise-method"><legend>How did it go?</legend>
        {task&&<p className="quiet-note">Choose an outcome to complete this calendar recall.</p>}
        <div className="practice-actions">{recallOutcomes.map(outcome=><button type="button" className="button secondary" key={outcome}
         disabled={busy||saving} onClick={()=>void record(outcome)}>{recallLabels[outcome]}</button>)}</div>
        {usedReference&&<p className="quiet-note">You reopened the problem during this exercise. Count this as assisted if you used the reference or a hint.</p>}
       </fieldset>}
      <button className="text-button" onClick={()=>{if(mayLeave())onClose();}}>Maybe later</button>
    </>}
    {error&&<p className="command-error" role="alert">{error}</p>}
   </>}
  </div>
 </Dialog>;
}
