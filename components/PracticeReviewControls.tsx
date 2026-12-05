'use client';
import {useRef,useState} from 'react';
import {CalendarDays} from 'lucide-react';
import {revisionExercises} from '@/lib/domain/revision-exercise';
import {addDays,today} from '@/lib/domain/planning';
import {formatCalendarDay} from '@/lib/domain/date-format';
import {recallLabels,recallOutcomes,type PracticeEdit,type PracticeReview} from '@/lib/domain/practice-schedule';
import type {RevisionState} from '@/lib/domain/revision-lists';
import type {Workspace} from '@/lib/domain/types';

export const reviewDate=(day:string)=>formatCalendarDay(day,{day:'numeric',month:'short',year:'numeric'});
type Edit=PracticeEdit extends infer Action?Action extends PracticeEdit?Omit<Action,'revision'|'problemId'|'operationId'|'expectedVersion'>:never:never;

export default function PracticeReviewControls({problemId,review,calendar,busy,mutate,openTask,startRevision,pickNext}:{
 problemId:string;review?:PracticeReview;calendar?:RevisionState;busy:boolean;
 mutate:(path:string,payload:Record<string,unknown>)=>Promise<Workspace|null|undefined>;
 openTask:(id:string)=>void;startRevision:(taskId?:string)=>void;pickNext?:()=>void;
}){
 const [correctingRecall,setCorrectingRecall]=useState<string|null>(null);
 const [pinned,setPinned]=useState<string|null>(null),[saving,setSaving]=useState(false),[message,setMessage]=useState('');
 const pending=useRef<{fingerprint:string;operationId:string;expectedVersion:number}|null>(null);
 const day=today(),reviewedToday=review?.lastRecall&&today(new Date(review.lastRecall.at))===day;
 const due=review?.pinnedDay??review?.due;
 const upcomingCalendar=calendar?.state!=='completed'?calendar:undefined;
 const last=review?.lastRecall,correctable=last?.previousInterval&&!last.taskId;
 async function apply(action:Edit){
  if(saving||busy)return;
  const fingerprint=JSON.stringify(action);
  if(pending.current?.fingerprint!==fingerprint||pending.current.expectedVersion!==(review?.version??0)){
   pending.current={fingerprint,operationId:crypto.randomUUID(),expectedVersion:review?.version??0};
  }
  const {operationId,expectedVersion}=pending.current;
  setSaving(true);setMessage('');
  try{
   if(await mutate('practice-review',{...action,problemId,operationId,expectedVersion})){
    setPinned(null);setCorrectingRecall(null);setMessage(action.action==='correct'?'Recall corrected.':'Revision schedule saved.');pending.current=null;
   }else setMessage('Check the saved schedule before trying again.');
  }finally{setSaving(false);}
 }
 return <details className="practice-review">
  <summary><CalendarDays size={16}/>Revision {upcomingCalendar?.taskId&&upcomingCalendar.date?<small>{reviewDate(upcomingCalendar.date)} · Calendar</small>:due&&review&&!review.paused?<small>{reviewDate(due)}{review.snoozedUntil&&review.snoozedUntil>day?' · Snoozed':''}</small>:null}</summary>
  <div className="practice-review-body">
   {upcomingCalendar?.taskId&&<><p className="quiet-note">This recall is on your calendar.</p><button type="button" className="button secondary" disabled={busy||saving} onClick={()=>startRevision(upcomingCalendar.taskId)}>Revise</button><button type="button" className="text-button" onClick={()=>openTask(upcomingCalendar.taskId!)}>Open calendar task</button></>}
   {!review||review.paused?<button type="button" className="button secondary" disabled={busy||saving} onClick={()=>void apply({action:'enroll'})}>{review?.paused?'Resume revision schedule':'Add to revision schedule'}</button>:<>
    {!upcomingCalendar?.taskId&&<>{reviewedToday?<p className="quiet-note">You recorded today’s recall.</p>:<button type="button" className="button secondary" disabled={busy||saving} onClick={()=>startRevision()}>Revise</button>}
    <div className="practice-actions">
     <button type="button" className="text-button" disabled={busy||saving} onClick={()=>setPinned(pinned===null?due||day:null)}>{review.pinnedDay?'Change pinned date':'Choose a date'}</button>
     {review.pinnedDay&&<button type="button" className="text-button" disabled={busy||saving} onClick={()=>void apply({action:'pin',day:null})}>Use suggested date</button>}
     <button type="button" className="text-button" disabled={busy||saving} onClick={()=>void apply({action:'snooze',until:review.snoozedUntil&&review.snoozedUntil>day?null:addDays(day,1)})}>{review.snoozedUntil&&review.snoozedUntil>day?'End snooze':'Snooze until tomorrow'}</button>
    </div>
    {pinned!==null&&<form className="practice-actions" onSubmit={event=>{event.preventDefault();void apply({action:'pin',day:pinned});}}>
     <label>Revision date<input type="date" required value={pinned} onChange={event=>setPinned(event.target.value)}/></label>
     <button type="submit" className="button secondary" disabled={busy||saving}>Save date</button>
     <button type="button" className="text-button" onClick={()=>setPinned(null)}>Cancel</button>
    </form>}</>}
    <button type="button" className="text-button" disabled={busy||saving} onClick={()=>void apply({action:'pause'})}>Pause revision schedule</button>
   </>}
   {last&&<p className="quiet-note">Last recall · {reviewDate(today(new Date(last.at)))} · {recallLabels[last.outcome]}{last.method?' · '+revisionExercises[last.method].title:''}</p>}
   {last&&correctable&&(correctingRecall===last.at
    ?<div className="practice-actions" role="group" aria-label="Correct recall outcome">
      {recallOutcomes.filter(outcome=>outcome!==last.outcome).map(outcome=><button type="button" className="button secondary" key={outcome} disabled={busy||saving} onClick={()=>void apply({action:'correct',recallAt:last.at,outcome})}>{recallLabels[outcome]}</button>)}
      <button type="button" className="text-button" onClick={()=>setCorrectingRecall(null)} disabled={saving}>Cancel</button>
     </div>
    :<button type="button" className="text-button" disabled={busy||saving} onClick={()=>setCorrectingRecall(last.at)}>Correct last recall</button>)}
   {message&&<p className="quiet-note" role="status">{message}</p>}
   {reviewedToday&&pickNext&&<button type="button" className="button secondary" disabled={busy||saving} onClick={pickNext}>Pick another problem</button>}
  </div>
 </details>;
}
