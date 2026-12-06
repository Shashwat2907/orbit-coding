import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dashboardActivity,dashboardNextTask,dashboardPlanAction,observedTime,validDashboardDay} from '../lib/domain/dashboard.ts';
import {createProposal} from '../lib/domain/planning.ts';
import type {Workspace,Task,Attempt,DevelopmentChange} from '../lib/domain/types.ts';
const day='2026-10-17';
function task(id:string,status:Task['status']='not_started',date=day):Task{return {id,title:id,date,status,track:'dsa',topic:'arrays',type:'Practice',scope:'Core',prerequisite:'',resource:'https://leetcode.com/problems/two-sum/',resourceTitle:'Two Sum',minutes:35,logged:0,buffer:0,instructions:'Explain your invariant',criteria:'Test boundaries',minimum:'',notes:'',evidence:'',sourceRow:1};}
function state(tasks:Task[]=[]):Workspace{return {tasks,revision:4,version:1,importedAt:'',problems:[],attempts:[],sessions:[],messages:[],checks:[],insights:[],jobs:[],proposals:[],connections:[],notifications:[],searchIndex:[],audit:[],sheetBaselines:{},aiUsage:{date:day,count:0},setupAcknowledged:true,settings:{startDate:day,weekdayMinutes:360,weekendMinutes:480,weekdayMax:480,weekendMax:720,dsaRatio:.6,collegeMinutes:60,homeworkMinutes:0,absences:[],maintenanceMinutes:60,theme:'light',reminders:false,startReminder:'07:00',endReminder:'23:30',reviewReminder:'23:00',robotMotion:true,aiConsent:false,calendars:[]}};}
function attempt(id:string,timestamp:string,url='https://leetcode.com/problems/two-sum/'):Attempt{return {id,providerId:id,provider:'leetcode',title:'Two Sum',timestamp,problemUrl:url,verdict:'Accepted',language:'cpp',assistance:'Unknown'};}
test('daily activity uses complete records, not bounded history or preview sizes',()=>{
 const s=state();s.attempts=Array.from({length:241},(_,i)=>attempt(String(i),'2026-10-17T08:00:00Z'));s.attempts.push(attempt('previous','2026-10-16T08:00:00Z'));
 s.development=Array.from({length:7},(_,i)=>({id:String(i),timestamp:'2026-10-17T07:00:00Z',repo:'learning',sha:String(i),url:'https://github.com/example',message:'Build',files:[]}) as DevelopmentChange);
 const before=JSON.stringify(s),summary=dashboardActivity(s,day);assert.equal(summary.submissions,241);assert.equal(summary.solvedProblems,1);assert.equal(summary.recentAttempts.length,4);assert.equal('commits' in summary,false);assert.equal('recentCommits' in summary,false);assert.equal(JSON.stringify(s),before);
});
test('day boundaries use India time, exclude fixtures and collapse canonical problem aliases',()=>{
 const s=state();s.attempts=[attempt('before','2026-10-16T18:29:59Z'),attempt('start','2026-10-16T18:30:00Z'),attempt('last','2026-10-17T18:29:59Z','https://leetcode.com/problems/two-sum/description/'),attempt('after','2026-10-17T18:30:00Z'),attempt('local-test-1','2026-10-17T08:00:00Z')];
 const summary=dashboardActivity(s,day);assert.equal(summary.submissions,2);assert.equal(summary.acceptedSubmissions,2);assert.equal(summary.solvedProblems,1);
});
test('accepted work opens a learning check rather than another solve session',()=>{
 const solved=task('accepted','solved'),other=task('ready');const s=state([solved,other]);const next=dashboardNextTask(s,day)!;assert.equal(next.task.id,'accepted');assert.equal(next.kind,'learning_check');assert.equal(solved.status,'solved');
 s.sessions=[{id:'active',taskId:solved.id,startedAt:day+'T07:00:00Z',resumedAt:null,pausedAt:day+'T07:01:00Z',endedAt:null,seconds:60}];assert.equal(dashboardNextTask(s,day)?.kind,'learning_check');
});
test('ready selection respects prerequisites, outcomes, date, optional backlog and exhausted steps',()=>{
 const pending=task('prerequisite','not_started','2026-10-20'),blocked=task('blocked');blocked.prerequisite=pending.id;
 const complete=task('complete','independent'),empty=task('empty');empty.logged=empty.minutes;
 const optional=task('optional','not_started','2026-10-15');optional.scope='Optional';
 const ready=task('ready');const s=state([pending,blocked,complete,empty,optional,ready]);assert.equal(dashboardNextTask(s,day)?.task.id,'ready');
 ready.status='deferred';assert.equal(dashboardNextTask(s,day),undefined);
 const continuation=task('continuation','not_started','2026-10-19');s.tasks.push(continuation);s.studyBlocks=[{id:'slot',taskId:continuation.id,date:day,time:'07:00',minutes:30,buffer:false,continuation:true}];assert.equal(dashboardNextTask(s,day)?.task.id,'continuation');
});
test('the DSA task leads even when an earlier development timer is open',()=>{
 const dsa=task('active'),web={...task('web'),track:'web' as const};const s=state([dsa,web]);assert.equal(dashboardNextTask(s,day)?.task.id,'active');
 s.sessions=[{id:'session',taskId:web.id,startedAt:day+'T07:00:00Z',resumedAt:null,pausedAt:null,endedAt:null,seconds:10}];
 assert.equal(dashboardNextTask(s,day)?.kind,'focus');
 s.sessions[0].taskId=dsa.id;
 assert.equal(dashboardNextTask(s,day)?.kind,'session');
});
test('recovery cannot reinitialize an approved schedule or change dates before acceptance',()=>{
 const missed=task('missed','not_started','2026-10-17'),future=task('future','not_started','2027-05-01'),completed=task('completed','independent','2026-10-17');
 const s=state([missed,future,completed]);s.studyBlocks=s.tasks.map(t=>({id:t.id,taskId:t.id,date:t.date,time:'07:00',minutes:35,buffer:false,continuation:false}));
 assert.equal(dashboardPlanAction(s,true),'create');assert.equal(dashboardPlanAction({...s,setupAcknowledged:false},true),'initial');assert.equal(dashboardPlanAction({...s,setupAcknowledged:false},false),'create');
 const before=JSON.stringify(s);assert.throws(()=>createProposal(s,day,'Initial',true),/already initialized/);const recovery=createProposal(s,day,'Missed work');assert.deepEqual(recovery.moves.map(m=>m.taskId),['missed']);assert.equal(JSON.stringify(s),before);
});
test('captured seconds stay exact and invalid dates cannot normalize into another day',()=>{
 assert.equal(observedTime(99),'1m 39s');assert.equal(observedTime(2),'2s');assert.equal(observedTime(3661),'1h 1m');assert.ok(validDashboardDay('2028-02-29'));assert.ok(!validDashboardDay('2026-02-29'));assert.ok(!validDashboardDay('2026-04-31'));assert.ok(!validDashboardDay('not-a-date'));
});

test('a solve linked to an earlier task cannot satisfy a new revision on the same day',async()=>{
 const {completionEvidence,confirmTaskCompletion}=await import('../lib/domain/task-completion.ts');
 const first=task('first','independent'),revision={...task('revision'),type:'Revision'};const s=state([first,revision]);
 const earlier={...attempt('earlier','2026-10-17T07:00:00Z'),taskId:first.id};s.attempts=[earlier];
 assert.equal(completionEvidence(s,revision).ids.length,0);assert.throws(()=>confirmTaskCompletion(s,revision,{confirmCriteria:true,assistance:'Independent'}),/No current evidence/);
 s.attempts.push({...attempt('fresh','2026-10-17T08:00:00Z'),taskId:revision.id});assert.deepEqual(completionEvidence(s,revision).ids,['fresh']);
});
test('unlinked source already confirmed for another task is not reused as a new recall',async()=>{
 const {completionEvidence}=await import('../lib/domain/task-completion.ts');const first=task('first','independent'),revision=task('revision');
 first.completion={at:day+'T07:00:00Z',evidenceIds:['used'],source:'captured_and_confirmed',assistance:'Independent'};
 const s=state([first,revision]);s.attempts=[attempt('used',day+'T06:00:00Z'),attempt('fresh',day+'T08:00:00Z')];assert.deepEqual(completionEvidence(s,revision).ids,['fresh']);
});

test('review focus retains acceptance, while session and prerequisite guards remain intact',async()=>{
 const {startTaskSession}=await import('../lib/domain/session-start.ts');const accepted=task('accepted','solved'),s=state([accepted]);
 const session=startTaskSession(s,accepted.id,day+'T07:00:00Z');assert.equal(s.tasks[0].status,'solved');assert.equal(session.taskId,accepted.id);assert.throws(()=>startTaskSession(s,accepted.id,day+'T08:00:00Z'),/already open/);
 session.endedAt=day+'T07:01:00Z';accepted.status='independent';assert.throws(()=>startTaskSession(s,accepted.id,day+'T08:00:00Z'),/complete/);
 const prerequisite=task('prerequisite'),blocked=task('dependent');blocked.prerequisite=prerequisite.id;const other=state([prerequisite,blocked]);assert.throws(()=>startTaskSession(other,blocked.id,day+'T08:00:00Z'),/prerequisite/);
 assert.equal(other.sessions.length,0);startTaskSession(other,prerequisite.id,day+'T08:00:00Z');assert.equal(prerequisite.status,'in_progress');
});

test('an open archived timer is never selected for an exact DSA submission',async()=>{
 const {taskForSubmission}=await import('../lib/domain/problem-history.ts');
 const dsa=task('dsa','in_progress'),dev={...task('dev','in_progress'),track:'web' as const};
 const s=state([dev,dsa]);
 s.sessions=[{id:'earlier',taskId:dev.id,startedAt:day+'T07:00:00Z',resumedAt:day+'T07:00:00Z',pausedAt:null,endedAt:null,seconds:0}];
 assert.equal(taskForSubmission(s.tasks,s.sessions,dsa.resource,day+'T08:00:00Z')?.id,dsa.id);
});
