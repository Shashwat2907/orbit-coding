import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {addTrackedProblem} from '../lib/domain/problem-metadata.ts';
import {problemIdentity} from '../lib/domain/problem-history.ts';
import {changeRevisionList} from '../lib/domain/revision-lists.ts';
import {applyCalendarRecall,changePracticeReview,practiceEditSchema,practiceReview,recallScheduleStates,type PracticeEdit} from '../lib/domain/practice-schedule.ts';
import {pickPractice,type PracticeFilter} from '../lib/domain/practice-picker.ts';
import type {Attempt,Problem,Task,Workspace} from '../lib/domain/types.ts';

const enrollment=new Date('2026-12-05T18:35:00.000Z'); // December 6 in the workspace.
const instant=(day:string)=>new Date(day+'T06:00:00.000Z');
function problem(s:Workspace,slug:string,provider='leetcode'){
 const url=provider==='leetcode'?'https://leetcode.com/problems/'+slug+'/':'https://codeforces.com/problemset/problem/'+slug;
 return addTrackedProblem(s,{url,title:slug},{title:slug,tags:['Arrays'],difficulty:'Medium'}).problem;
}
function attempt(p:Problem,id:string,date:string,assistance='Independent',verdict='Accepted'):Attempt{
 return {id,provider:p.url.includes('leetcode')?'leetcode':'codeforces',providerId:id,problemUrl:p.url,title:p.title,assistance,verdict,language:'cpp',timestamp:instant(date).toISOString()};
}
function change(s:Workspace,p:Problem,action:Record<string,unknown>,at=enrollment){
 const edit=practiceEditSchema.parse({problemId:p.id,operationId:crypto.randomUUID(),revision:s.revision,expectedVersion:practiceReview(s,p)?.version??0,...action});
 return changePracticeReview(s,edit,at);
}
const revision=(p:Problem,date:string):Task=>({id:'calendar-'+p.id,track:'dsa',title:p.title,topic:'',instructions:'Recall',criteria:'',minimum:'',resource:p.url,resourceTitle:p.title,minutes:25,buffer:0,date,status:'not_started',logged:0,notes:'',evidence:'',prerequisite:'',scope:'Core',type:'Revision',sourceRow:0});
const options={day:'2026-12-13',mode:'mixed',platform:'any'} satisfies PracticeFilter;

test('enrollment is explicit and outcomes schedule from the actual local recall date',()=>{
 const s=initialWorkspace(),a=problem(s,'hinted'),b=problem(s,'ordinary');
 changeRevisionList(s,{action:'create',name:'My problems',problemId:b.id});
 s.attempts.push(attempt(a,'a','2026-12-01','Assisted'));
 assert.deepEqual([...recallScheduleStates(s,options.day)],[]);
 change(s,a,{action:'enroll'});
 change(s,b,{action:'enroll'});
 assert.equal(practiceReview(s,a)?.due,'2026-12-07');assert.equal(practiceReview(s,b)?.due,'2026-12-09');
 assert.equal(s.tasks.length,0);
 change(s,a,{action:'recall',outcome:'confident'},instant('2026-12-12'));
 assert.equal(practiceReview(s,a)?.due,'2026-12-16');
 change(s,a,{action:'recall',outcome:'difficult'},instant('2026-12-16'));
 assert.equal(practiceReview(s,a)?.intervalDays,4);
 change(s,a,{action:'recall',outcome:'assisted'},instant('2026-12-20'));
 assert.equal(practiceReview(s,a)?.due,'2026-12-21');
 assert.throws(()=>change(s,a,{action:'recall',outcome:'confident'},instant('2026-12-20')),/already recorded/);
});

test('retries and stale writes preserve one review, pins and snoozes preserve the baseline',()=>{
 const s=initialWorkspace(),a=problem(s,'review-me');
 change(s,a,{action:'enroll'});
 const edit:PracticeEdit={action:'recall',outcome:'confident',expectedVersion:1,problemId:a.id,revision:s.revision,operationId:crypto.randomUUID()};
 assert.equal(changePracticeReview(s,edit,instant('2026-12-10')),true);
 assert.equal(changePracticeReview(s,edit,instant('2026-12-11')),false);
 change(s,a,{action:'pin',day:'2026-12-12'});
 assert.equal(recallScheduleStates(s,'2026-12-12').get(problemIdentity(a.url))?.date,'2026-12-12');
 change(s,a,{action:'snooze',until:'2026-12-14'},instant('2026-12-12'));
 assert.equal(recallScheduleStates(s,'2026-12-13').get(problemIdentity(a.url))?.state,'upcoming');
 assert.equal(practiceReview(s,a)?.due,'2026-12-16');
 assert.equal(practiceReview(s,a)?.pinnedDay,'2026-12-12');
 assert.equal(pickPractice(s,options),undefined);
 assert.throws(()=>changePracticeReview(s,edit,instant('2026-12-14')),/changed/);
 change(s,a,{action:'recall',outcome:'confident'},instant('2026-12-14'));
 assert.equal(practiceReview(s,a)?.due,'2026-12-26');
 assert.equal(practiceReview(s,a)?.pinnedDay,undefined);
 assert.equal(practiceReview(s,a)?.snoozedUntil,undefined);
 change(s,a,{action:'pause'});
 assert.equal(recallScheduleStates(s,'2026-12-27').size,0);
 change(s,a,{action:'enroll'});
 assert.equal(practiceReview(s,a)?.due,'2026-12-26');
 assert.equal(s.attempts.length,0);
});

test('accepted calendar dates take priority and an explicit calendar outcome advances the schedule',()=>{
 const s=initialWorkspace(),a=problem(s,'calendar'),key=problemIdentity(a.url);
 change(s,a,{action:'enroll'});
 change(s,a,{action:'pin',day:'2026-12-08'});
 const task=revision(a,'2026-12-11');s.tasks.push(task);
 assert.equal(recallScheduleStates(s,'2026-12-10').get(key)?.date,'2026-12-11');
 assert.equal(pickPractice(s,{...options,day:'2026-12-10'}),undefined);
 assert.equal(pickPractice(s,options)?.taskId,task.id);
 assert.throws(()=>change(s,a,{action:'recall',outcome:'confident'},instant('2026-12-12')),/calendar recall/);
 task.completion={source:'self_reported',at:instant('2026-12-12').toISOString(),assistance:'Assisted',evidenceIds:[]};task.status='assisted';
 applyCalendarRecall(s,task,instant('2026-12-12'));applyCalendarRecall(s,task,instant('2026-12-12'));
 assert.equal(practiceReview(s,a)?.version,3);
 assert.equal(practiceReview(s,a)?.due,'2026-12-13');
 assert.equal(practiceReview(s,a)?.pinnedDay,undefined);
});

test('pick honors mode, due date, platform, known history, time and evidence',()=>{
 const s=initialWorkspace(),a=problem(s,'past-one'),b=problem(s,'past-two'),fresh=problem(s,'fresh-variant'),old=problem(s,'earlier-attempt'),recall=problem(s,'due'),pinned=problem(s,'pinned');
 s.attempts=[attempt(a,'a','2026-12-01'),attempt(b,'b','2026-12-02')];
 s.practicePreviouslyAttempted=[problemIdentity(old.url)];
 change(s,recall,{action:'enroll'});change(s,pinned,{action:'enroll'});
 change(s,pinned,{action:'pin',day:options.day});
 assert.equal(pickPractice(s,options)?.problem.id,pinned.id);
 assert.equal(pickPractice(s,{...options,excluded:[problemIdentity(pinned.url)]})?.problem.id,recall.id);
 assert.equal(pickPractice(s,{...options,reviewedThisSession:true})?.problem.id,fresh.id);
 assert.equal(pickPractice(s,{...options,mode:'revision',reviewedThisSession:true})?.problem.id,pinned.id);
 assert.equal(pickPractice(s,{...options,mode:'fresh'})?.evidence.length,2);
 assert.equal(pickPractice(s,{...options,mode:'fresh',maxMinutes:15}),undefined);
 assert.equal(pickPractice(s,{...options,platform:'codeforces'}),undefined);
 assert.equal(pickPractice(s,{...options,mode:'fresh',excluded:[problemIdentity(fresh.url)]}),undefined);
});

test('cold start uses explicit choices and contest practice stays within the selection',()=>{
 const s=initialWorkspace(),a=problem(s,'42/A','codeforces'),b=problem(s,'42/B','codeforces'),foreign=problem(s,'43/A','codeforces');
 assert.equal(pickPractice(s,options),undefined);
 const {list}=changeRevisionList(s,{action:'create',name:'Practice',problemId:b.id});
 assert.equal(pickPractice(s,{...options,listId:list.id})?.problem.id,b.id);
 assert.equal(pickPractice(s,{...options,mode:'fresh',platform:'codeforces',difficulty:'medium',offered:new Map([[problemIdentity(a.url),2]])})?.problem.id,b.id);
 s.attempts.push({...attempt(a,'round','2026-12-07','Unknown','WRONG_ANSWER'),codeforcesParticipation:{contestId:42,type:'CONTESTANT',source:'codeforces-api'}});
 assert.equal(pickPractice(s,{...options,mode:'upsolve',contest:'42'})?.problem.id,a.id);
 assert.equal(pickPractice(s,{...options,mode:'upsolve',contest:'42',excluded:[problemIdentity(a.url)]})?.problem.id,b.id);
 assert.equal(pickPractice(s,{...options,mode:'upsolve',contest:'42',excluded:[problemIdentity(a.url),problemIdentity(b.url)]}),undefined);
 assert.equal(pickPractice(s,{...options,mode:'upsolve',contest:'43'})?.problem.id,foreign.id);
});

test('a completed calendar recall leaves its task intact and the next dates belong to the scheduler',()=>{
 const s=initialWorkspace(),a=problem(s,'calendar-follow-through'),key=problemIdentity(a.url);
 change(s,a,{action:'enroll'});
 const task=revision(a,'2026-12-10');
 s.tasks.push(task);
 task.completion={source:'self_reported',at:instant('2026-12-10').toISOString(),assistance:'Independent',evidenceIds:[]};task.status='independent';
 applyCalendarRecall(s,task,instant('2026-12-10'));
 assert.equal(recallScheduleStates(s,'2026-12-12').get(key)?.state,'upcoming');
 assert.equal(recallScheduleStates(s,'2026-12-13').get(key)?.state,'due');
 assert.equal(pickPractice(s,options)?.problem.id,a.id);
 assert.equal(pickPractice(s,options)?.taskId,undefined);
 assert.throws(()=>change(s,a,{action:'correct',recallAt:task.completion!.at,outcome:'confident'},instant('2026-12-13')),/cannot be corrected/);
 change(s,a,{action:'recall',outcome:'confident'},instant('2026-12-13'));
 assert.equal(practiceReview(s,a)?.due,'2026-12-19');
 assert.equal(task.status,'independent');assert.equal(task.date,'2026-12-10');
});

test('the latest recall can be corrected from its original date and interval without claiming a delayed new review',()=>{
 const s=initialWorkspace(),a=problem(s,'correction');
 change(s,a,{action:'enroll'});
 change(s,a,{action:'recall',outcome:'assisted'},instant('2026-12-10'));
 const recallAt=practiceReview(s,a)!.lastRecall!.at;
 change(s,a,{action:'pin',day:'2026-12-24'},instant('2026-12-11'));
 change(s,a,{action:'snooze',until:'2026-12-16'},instant('2026-12-11'));
 change(s,a,{action:'correct',outcome:'confident',recallAt},instant('2026-12-12'));
 let review=practiceReview(s,a)!;
 assert.equal(review.due,'2026-12-16');assert.equal(review.intervalDays,6);
 assert.equal(review.pinnedDay,'2026-12-24');assert.equal(review.snoozedUntil,'2026-12-16');assert.equal(review.lastRecall?.at,recallAt);
 assert.equal(change(s,a,{action:'correct',outcome:'confident',recallAt},instant('2026-12-13')),false);
 change(s,a,{action:'correct',outcome:'difficult',recallAt},instant('2026-12-13'));
 review=practiceReview(s,a)!;assert.equal(review.due,'2026-12-13');
 assert.throws(()=>change(s,a,{action:'correct',outcome:'assisted',recallAt:instant('2026-12-13').toISOString()}),/cannot be corrected/);
});

test('a later independent recall opens a fresh variation and a correction can withdraw that evidence',()=>{
 const s=initialWorkspace(),a=problem(s,'original'),b=problem(s,'variant'),aided=problem(s,'unrelated');
 aided.platformTags=['Trees'];
 s.attempts=[attempt(a,'accepted','2026-12-06','Unknown')];
 change(s,a,{action:'enroll'});assert.equal(pickPractice(s,{...options,mode:'fresh'}),undefined);
 change(s,a,{action:'recall',outcome:'difficult'},instant('2026-12-13'));
 const pick=pickPractice(s,{...options,mode:'fresh'})!;
 assert.equal(pick.problem.id,b.id);assert.equal(pick.recallEvidence?.problemId,a.id);assert.equal(pick.evidence[0].id,'accepted');
 const recallAt=practiceReview(s,a)!.lastRecall!.at;
 change(s,a,{action:'correct',outcome:'assisted',recallAt},instant('2026-12-13'));
 assert.equal(pickPractice(s,{...options,mode:'fresh'}),undefined);
 assert.equal(s.attempts[0].assistance,'Unknown');
});

test('revision starts with an optional exercise method and only an explicit outcome saves the recall',()=>{
 const s=initialWorkspace(),a=problem(s,'prompted-recall');
 change(s,a,{action:'enroll'});
 assert.equal(practiceReview(s,a)?.lastRecall,undefined);
 assert.throws(()=>change(s,a,{action:'recall',method:'automatic',outcome:'confident'},instant('2026-12-13')));
 change(s,a,{action:'recall',method:'trace',outcome:'difficult'},instant('2026-12-13'));
 const recall=practiceReview(s,a)!.lastRecall!;
 assert.equal(recall.method,'trace');
 assert.equal(s.attempts.length,0);
 change(s,a,{action:'correct',recallAt:recall.at,outcome:'assisted'},instant('2026-12-13'));
 assert.equal(practiceReview(s,a)?.lastRecall?.method,'trace');
 assert.equal(practiceReview(s,a)?.due,'2026-12-14');
});
