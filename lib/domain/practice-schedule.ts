import {z} from 'zod';
import {revisionMethods,type RevisionMethod} from './revision-exercise.ts';
import {accepted,problemIdentity} from './problem-history.ts';
import {addDays,today} from './planning.ts';
import {revisionStates,RevisionListError,revisionTask} from './revision-lists.ts';
import {learningAttempt} from './learning-evidence.ts';
import type {Attempt,Problem,Task,Workspace} from './types.ts';

export const recallOutcomes=['assisted','difficult','confident'] as const;
export type RecallOutcome=(typeof recallOutcomes)[number];
export const recallLabels:Record<RecallOutcome,string>={
 assisted:'Needed help',difficult:'Recalled with effort',confident:'Recalled confidently',
};

const date=z.iso.date();
const intervalDays=z.number().int().min(1).max(60);
const scheduleEntry=z.object({
 version:z.number().int().positive(),
 enrolledAt:z.iso.datetime(),
 intervalDays,
 due:z.iso.date(),
 lastRecall:z.object({at:z.iso.datetime(),outcome:z.enum(recallOutcomes),method:z.enum(revisionMethods).optional(),previousInterval:intervalDays.optional(),taskId:z.string().max(240).optional()}).strict().optional(),
 pinnedDay:date.optional(),
 snoozedUntil:date.optional(),
 paused:z.boolean().optional(),
 operationId:z.string().uuid().optional(),
}).strict();
export type PracticeReview=z.infer<typeof scheduleEntry>;
export const practiceReviewsSchema=z.record(z.string().min(1).max(1200),scheduleEntry).superRefine((reviews,ctx)=>{
 if(Object.keys(reviews).length>5000||Object.keys(reviews).some(key=>['__proto__','constructor','prototype'].includes(key)))ctx.addIssue({code:'custom',message:'Invalid or excessive revision schedules.'});
});

const edit={problemId:z.string().min(1).max(240),expectedVersion:z.number().int().nonnegative(),operationId:z.string().uuid(),revision:z.number().int().nonnegative()};
export const practiceEditSchema=z.discriminatedUnion('action',[
 z.object({...edit,action:z.literal('enroll')}).strict(),
 z.object({...edit,action:z.literal('recall'),outcome:z.enum(recallOutcomes),method:z.enum(revisionMethods).optional()}).strict(),
 z.object({...edit,action:z.literal('correct'),recallAt:z.iso.datetime(),outcome:z.enum(recallOutcomes)}).strict(),
 z.object({...edit,action:z.literal('pin'),day:date.nullable()}).strict(),
 z.object({...edit,action:z.literal('snooze'),until:date.nullable()}).strict(),
 z.object({...edit,action:z.literal('pause')}).strict(),
]);
export type PracticeEdit=z.infer<typeof practiceEditSchema>;

export function practiceReview(s:Pick<Workspace,'practiceReviews'>,problem:Problem){
 const key=problemIdentity(problem.url);
 return s.practiceReviews&&Object.hasOwn(s.practiceReviews,key)?s.practiceReviews[key]:undefined;
}

function recallInterval(previous:number,outcome:RecallOutcome){
 return outcome==='assisted'?1:outcome==='difficult'?Math.max(2,previous):Math.min(60,Math.max(4,previous*2));
}

function nextRecall(current:PracticeReview,outcome:RecallOutcome,at:Date,taskId?:string,method?:RevisionMethod):PracticeReview{
 const interval=recallInterval(current.intervalDays,outcome);
 const next={...current,version:current.version+1,intervalDays:interval,due:addDays(today(at),interval),
  lastRecall:{at:at.toISOString(),outcome,previousInterval:current.intervalDays,...(taskId?{taskId}:{}),...(method?{method}:{})}};
 delete next.pinnedDay;
 delete next.snoozedUntil;
 return next;
}

function hintedAttempt(a:Attempt){
 return /^(assisted|hint(?:s|ed)?|needed (?:a )?hints?)$/i.test(a.assistance.trim());
}

export function changePracticeReview(s:Workspace,edit:PracticeEdit,at:Date){
 const problem=s.problems.find(p=>p.id===edit.problemId);
 if(!problem||!problem.url)throw new RevisionListError('This problem is unavailable for revision.',404);
 const key=problemIdentity(problem.url);
 if(!key||key.length>1200||['__proto__','constructor','prototype'].includes(key))throw new RevisionListError('This problem link cannot be scheduled.');
 const current=practiceReview(s,problem),day=today(at);
 if(current?.operationId===edit.operationId)return false;
 if(edit.action==='enroll'&&current&&!current.paused)return false;
 if((current?.version??0)!==edit.expectedVersion)throw new RevisionListError('Your revision schedule changed. Review the saved date before trying again.',409);
 let next:PracticeReview;
 if(edit.action==='correct'){
  const recall=current?.lastRecall;
  if(!current||!recall?.previousInterval||recall.taskId||recall.at!==edit.recallAt)throw new RevisionListError('This recall cannot be corrected here. Reopen the problem to see its current record.',409);
  if(recall.outcome===edit.outcome)return false;
  const interval=recallInterval(recall.previousInterval,edit.outcome);
  next={...current,version:current.version+1,intervalDays:interval,due:addDays(today(new Date(recall.at)),interval),lastRecall:{...recall,outcome:edit.outcome}};
 }else if(edit.action==='enroll'){
  if(current){
   next={...current,paused:false,version:current.version+1};
  }else{
   const latest=s.attempts.filter(a=>problemIdentity(a.problemUrl)===key&&learningAttempt(a)&&accepted(a)).reduce<Attempt|undefined>((last,a)=>!last||a.timestamp>last.timestamp?a:last,undefined);
   const interval=latest&&hintedAttempt(latest)?1:3;
   next={version:1,enrolledAt:at.toISOString(),intervalDays:interval,due:addDays(day,interval)};
  }
 }else{
  if(!current||current.paused)throw new RevisionListError('Add this problem to your schedule first.');
  if(edit.action==='recall'){
   const planned=revisionStates(s,day).get(key);
   if(planned?.taskId&&planned.state!=='completed')throw new RevisionListError('Record the outcome in your calendar recall for this problem.',409);
   if(current.lastRecall&&today(new Date(current.lastRecall.at))===day)throw new RevisionListError('You already recorded recall for this problem today.',409);
   next=nextRecall(current,edit.outcome,at,undefined,edit.method);
  }else{
   next={...current,version:current.version+1};
   if(edit.action==='pin'){
    if(edit.day)next.pinnedDay=edit.day;else delete next.pinnedDay;
    delete next.snoozedUntil;
   }else if(edit.action==='snooze'){
    if(edit.until&&edit.until<=day)throw new RevisionListError('Choose a day after today to snooze.');
    if(edit.until)next.snoozedUntil=edit.until;else delete next.snoozedUntil;
   }else{
    next.paused=true;
    delete next.pinnedDay;
    delete next.snoozedUntil;
   }
  }
 }
 s.practiceReviews={...s.practiceReviews,[key]:{...next,operationId:edit.operationId}};
 return true;
}

export function applyCalendarRecall(s:Workspace,task:Task,at:Date){
 if(task.track!=='dsa'||!revisionTask(task)||!task.completion)return;
 const key=problemIdentity(task.resource),current=s.practiceReviews?.[key];
 if(!current||current.paused||current.lastRecall?.taskId===task.id)return;
 // Calendar completion distinguishes independent from assisted, without
 // claiming a confident recall when the learner did not grade confidence.
 const exercise=task.completion.revisionExercise;
 const outcome=exercise?.outcome||(task.completion.assistance==='Independent'?'difficult':'assisted');
 s.practiceReviews={...s.practiceReviews,[key]:nextRecall(current,outcome,at,task.id,exercise?.method)};
}

export function recallScheduleStates(s:Pick<Workspace,'tasks'|'practiceReviews'>,day=today()){
 const states=revisionStates(s,day);
 for(const [key,review] of Object.entries(s.practiceReviews||{})){
  const calendar=states.get(key);
  if(review.paused||(calendar?.taskId&&calendar.state!=='completed'))continue;
  const date=review.pinnedDay??review.due;
  const snoozed=Boolean(review.snoozedUntil&&review.snoozedUntil>day);
  states.set(key,{state:!snoozed&&date<=day?'due':'upcoming',label:snoozed?'Snoozed':date<=day?'Recall due':'Recall scheduled',taskId:undefined,date:snoozed?review.snoozedUntil:date});
 }
 return states;
}
