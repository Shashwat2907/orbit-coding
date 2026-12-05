import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {addTrackedProblem} from '../lib/domain/problem-metadata.ts';
import {changeRevisionList} from '../lib/domain/revision-lists.ts';
import {createRevisionProposal,applyRevisionProposal,undoRevisionProposal,adjustRevisionProposal} from '../lib/domain/revision-planning.ts';
import {capacity,addDays,weekday} from '../lib/domain/planning.ts';
import {confirmTaskCompletion} from '../lib/domain/task-completion.ts';
import type {Task} from '../lib/domain/types.ts';
const day='2026-10-18',start='2026-10-19';
function fixture(){const s=initialWorkspace();Object.assign(s.settings,{startDate:day,weekdayMinutes:120,weekendMinutes:120,homeworkMinutes:0,collegeMinutes:0,dsaRatio:.6,windows:{weekday:[{time:'07:00',minutes:120,label:'Morning'}],weekend:[{time:'07:00',minutes:120,label:'Morning'}]}});const a=addTrackedProblem(s,{url:'https://leetcode.com/problems/two-sum/',title:'Two Sum'},null).problem,b=addTrackedProblem(s,{url:'https://codeforces.com/problemset/problem/1/A',title:'Theatre Square'},null).problem;const {list}=changeRevisionList(s,{action:'create',name:'Recall',problemId:a.id});changeRevisionList(s,{action:'add',id:list.id,expectedVersion:list.version,problemId:b.id});const input={listId:list.id,expectedVersion:list.version,itemIds:list.items.map(i=>i.id),start,days:14,minutes:35};return {s,a,b,list,input};}
function recall(url:string,id='existing'):Task{return {id,title:'Recall',track:'dsa',topic:'',instructions:'Blank editor',criteria:'Explain and solve',minimum:'Explain',resource:url,resourceTitle:'Problem',minutes:45,buffer:0,date:'2026-10-17',status:'not_started',logged:0,notes:'Keep',evidence:'',prerequisite:'',scope:'Core',type:'Revision',sourceRow:0};}
test('recall preview protects original records, fills free clock time, respects absences/calendar and applies only on acceptance',()=>{
 const {s,a,input}=fixture(),protectedTask={...recall(a.url,'other'),type:'Practice',resource:'https://leetcode.com/problems/other/',date:start,minutes:60,track:'web' as const};s.tasks=[protectedTask];s.studyBlocks=[{id:'busy',taskId:protectedTask.id,date:start,time:'07:00',minutes:60,continuation:false,buffer:false}];s.settings.absences=['2026-10-20'];s.connections.push({id:'icloud',label:'calendar',status:'synced',message:'',data:{busy:[{start:'2026-10-21T07:00:00+05:30',end:'2026-10-21T08:00:00+05:30'}]}});
 const before=structuredClone(s),p=createRevisionProposal(s,input,day);assert.deepEqual(s,before);assert.equal(p.moves.length,2);assert(p.allocations!.filter(b=>b.id!=='busy').every(b=>b.date!=='2026-10-20'));assert(p.allocations!.filter(b=>b.date===start&&b.id!=='busy').every(b=>b.time>='08:00'));assert(p.allocations!.filter(b=>b.date==='2026-10-21').every(b=>b.time>='08:00'));
 for(const date of new Set(p.allocations!.map(b=>b.date))){const blocks=p.allocations!.filter(b=>b.date===date).sort((a,b)=>a.time.localeCompare(b.time));assert(blocks.reduce((n,b)=>n+b.minutes,0)<=capacity(s,date));for(let i=1;i<blocks.length;i++){const minute=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3));assert(minute(blocks[i].time)>=minute(blocks[i-1].time)+blocks[i-1].minutes);}}
 applyRevisionProposal(s,p,day);assert.equal(s.tasks.length,3);assert.deepEqual(s.tasks[0],protectedTask);assert.equal(s.attempts.length,0);assert.equal(s.problems.length,2);assert.equal(s.revisionLists![0].items.length,2);undoRevisionProposal(s,p);assert.deepEqual(s.tasks,before.tasks);assert.deepEqual(s.studyBlocks,before.studyBlocks);
});
test('same-problem unallocated recall is reused, begun/allocated/blocked recalls stay in place, and other lists never duplicate open work',()=>{
 const {s,a,list,input}=fixture();s.tasks=[recall(a.url)];let p=createRevisionProposal(s,input,day);assert.equal(p.revisionPlan!.entries[0].kind,'reuse');assert.equal(p.revisionPlan!.entries[0].task?.minutes,45);const old=s.tasks[0].date;applyRevisionProposal(s,p,day);assert.equal(s.tasks.length,2);assert.equal(s.tasks[0].notes,'Keep');assert.notEqual(s.tasks[0].date,old);undoRevisionProposal(s,p);assert.equal(s.tasks[0].date,old);
 for(const status of ['in_progress','solved','blocked','deferred'] as const){s.tasks[0].status=status;p=createRevisionProposal(s,input,day);assert.equal(p.revisionPlan!.entries[0].kind,'existing');assert.equal(p.moves.length,1);}s.tasks[0].status='not_started';s.studyBlocks=[{id:'slot',taskId:'existing',date:start,time:'07:00',minutes:45,continuation:false,buffer:false}];p=createRevisionProposal(s,input,day);assert.equal(p.revisionPlan!.entries[0].kind,'existing');assert.equal(p.allocations![0].id,'slot');assert.equal(list.items.length,2);
});
test('no capacity produces honest unplaced entries, partial allocations roll back, and impossible plans cannot be accepted',()=>{
 const {s,input}=fixture();s.settings.weekdayMinutes=20;const p=createRevisionProposal(s,{...input,days:1,minutes:35},day);assert(p.revisionPlan!.entries.every(e=>e.kind==='unplaced'));assert.equal(p.allocations!.length,0);assert.throws(()=>applyRevisionProposal(s,p,day),/No new allocations/);assert.equal(s.tasks.length,0);
});
test('stale list/schedule/learning changes reject acceptance and undo without overwriting later work; unrelated updates are allowed',()=>{
 const {s,list,input}=fixture(),p=createRevisionProposal(s,input,day);s.revision+=10;s.settings.theme='dark';s.problems[0].platformTags=['Array'];applyRevisionProposal(s,p,day);s.revision++;s.sessions.push({id:'session',taskId:p.moves[0].taskId,startedAt:day+'T07:00:00Z',resumedAt:null,pausedAt:null,endedAt:null,seconds:0});assert.throws(()=>undoRevisionProposal(s,p),/Later work/);
 const f=fixture(),q=createRevisionProposal(f.s,f.input,day);f.list.version++;assert.throws(()=>applyRevisionProposal(f.s,q,day),/changed/);const r=createRevisionProposal(f.s,{...f.input,expectedVersion:f.list.version},day);f.s.settings.absences=[start];assert.throws(()=>applyRevisionProposal(f.s,r,day),/changed/);assert.equal(list.items.length,2);
});
test('adjustment replaces a preview without changing work; validation rejects missing entries, archived lists, bad dates and duplicates',()=>{
 const {s,list,input}=fixture(),p=createRevisionProposal(s,input,day);s.proposals.push(p);const q=adjustRevisionProposal(s,p,{start:'2026-10-22',days:7,minutes:20},day);assert.equal(p.status,'rejected');assert.equal(q.status,'pending');assert.equal(q.revisionPlan!.start,'2026-10-22');assert.equal(s.tasks.length,0);assert.equal(s.studyBlocks,undefined);
 for(const bad of [{start:day},{start:'2026-02-31'},{days:91},{minutes:0},{itemIds:[]},{itemIds:[input.itemIds[0],input.itemIds[0]]},{itemIds:['missing']}])assert.throws(()=>createRevisionProposal(s,{...input,...bad},day));list.archivedAt=new Date().toISOString();assert.throws(()=>createRevisionProposal(s,input,day),/Restore/);
});
test('new independent recall completion keeps the bookmark; completion evidence is not fabricated and undo cannot erase it',()=>{
 const {s,input,list}=fixture(),p=createRevisionProposal(s,{...input,itemIds:[input.itemIds[0]]},day);applyRevisionProposal(s,p,day);const task=s.tasks[0];assert.throws(()=>confirmTaskCompletion(s,task,{confirmCriteria:true,assistance:'Independent'}),/No current evidence/);s.attempts.push({id:'fresh-accepted',provider:'leetcode',providerId:'fresh',title:task.title,problemUrl:task.resource,verdict:'Accepted',timestamp:task.date+'T08:00:00+05:30',language:'cpp',assistance:'Independent',taskId:task.id});confirmTaskCompletion(s,task,{confirmCriteria:true,assistance:'Independent'});assert.equal(task.status,'independent');assert.equal(task.completion?.source,'captured_and_confirmed');assert.equal(list.items.length,2);assert.throws(()=>undoRevisionProposal(s,p),/Later work/);
});
test('weekly DSA share and unallocated dated work are protected across continuation blocks',()=>{
 const {s,a,input}=fixture();s.tasks=[{...recall(a.url,'core'),resource:'https://leetcode.com/problems/other/',type:'Practice',date:start,minutes:110}];const p=createRevisionProposal(s,{...input,minutes:120},day);for(const date of new Set(p.allocations!.map(b=>b.date))){const newMinutes=p.allocations!.filter(b=>b.date===date).reduce((n,b)=>n+b.minutes,0);assert(newMinutes+(date===start?110:0)<=capacity(s,date));}const byWeek=new Map<string,number>();for(const b of p.allocations!){const w=addDays(b.date,-((weekday(b.date)+6)%7));byWeek.set(w,(byWeek.get(w)||0)+b.minutes);}for(const [w,n]of byWeek){let cap=0;for(let i=0;i<7;i++)cap+=capacity(s,addDays(w,i));assert(n+(start>=w&&start<=addDays(w,6)?110:0)<=Math.floor(cap*s.settings.dsaRatio));}
});

test('undo protects personal notes and task-linked coaching even before the learner starts a timer',()=>{
 for(const kind of ['note','coaching']){const {s,input}=fixture(),p=createRevisionProposal(s,input,day);applyRevisionProposal(s,p,day);if(kind==='note')s.tasks[0].notes='My new reasoning';else s.messages.push({id:'new-coach',role:'user',text:'Why does this work?',timestamp:new Date().toISOString(),taskId:s.tasks[0].id,intent:'discuss',evidenceIds:[]});assert.throws(()=>undoRevisionProposal(s,p),/Later work/);assert.equal(s.tasks.length,2);}
});

test('fractional imported estimates receive conservative whole-minute allocations',()=>{const {s,a,input}=fixture();s.tasks=[{...recall(a.url),minutes:35.5}];const p=createRevisionProposal(s,{...input,itemIds:[input.itemIds[0]]},day);assert.equal(p.revisionPlan!.entries[0].kind,'reuse');assert.equal(p.allocations!.reduce((n,b)=>n+b.minutes,0),36);assert.equal(s.tasks[0].minutes,35.5);});

test('explicit rescheduling moves an allocated unstarted recall, retains its identity and work, and undo restores exact blocks',()=>{
 const {s,a,input,list}=fixture(),old=recall(a.url),protectedTask={...recall('https://leetcode.com/problems/other/','protected'),track:'web' as const,type:'Practice',date:'2026-10-21',minutes:30};
 s.tasks=[old,protectedTask];s.studyBlocks=[{id:'old-slot',taskId:old.id,date:old.date,time:'07:00',minutes:45,continuation:false,buffer:false},{id:'protected-slot',taskId:protectedTask.id,date:protectedTask.date,time:'07:30',minutes:30,continuation:false,buffer:false}];
 const before=structuredClone(s),p=createRevisionProposal(s,{...input,itemIds:[input.itemIds[0]],start:'2026-10-21',days:2,minutes:15,reschedule:true},day);
 assert.equal(p.revisionPlan!.entries[0].kind,'reuse');assert.equal(p.revisionPlan!.reschedule,true);assert.equal(p.moves[0].taskId,old.id);assert.equal(p.moves[0].minutes,45);assert.equal(p.moves[0].from,old.date);
 assert.deepEqual(s.tasks,before.tasks);assert.deepEqual(s.studyBlocks,before.studyBlocks);assert(!p.allocations!.some(b=>b.id==='old-slot'));assert.deepEqual(p.allocations!.find(b=>b.id==='protected-slot'),before.studyBlocks![1]);
 applyRevisionProposal(s,p,day);assert.equal(s.tasks.length,2);assert.equal(s.tasks[0].id,old.id);assert.equal(s.tasks[0].notes,'Keep');assert.equal(s.tasks[0].criteria,old.criteria);assert.equal(s.tasks[0].minutes,45);assert.equal(s.tasks[0].date,'2026-10-21');assert.equal(list.items.length,2);assert.equal(s.attempts.length,0);
 undoRevisionProposal(s,p);assert.deepEqual(s.tasks,before.tasks);assert.deepEqual(s.studyBlocks,before.studyBlocks);assert.equal(list.items.length,2);
});
test('rescheduling is opt-in and keeps started or blocked recalls in place',()=>{
 const {s,a,input}=fixture();s.tasks=[recall(a.url)];s.studyBlocks=[{id:'old-slot',taskId:'existing',date:s.tasks[0].date,time:'07:00',minutes:45,continuation:false,buffer:false}];
 const only={...input,itemIds:[input.itemIds[0]]};assert.equal(createRevisionProposal(s,only,day).revisionPlan!.entries[0].kind,'existing');
 for(const kind of ['status','logged','session','attempt','steps','coaching']){
  const next=structuredClone(s);if(kind==='status')next.tasks[0].status='blocked';if(kind==='logged')next.tasks[0].logged=1;
  if(kind==='session')next.sessions.push({id:'started',taskId:'existing',startedAt:day+'T07:00:00Z',resumedAt:null,pausedAt:null,endedAt:day+'T07:01:00Z',seconds:60});
  if(kind==='attempt')next.attempts.push({id:'attempt',provider:'leetcode',providerId:'123',problemUrl:a.url,title:a.title,verdict:'Wrong Answer',language:'cpp',timestamp:day+'T07:00:00Z',taskId:'existing',assistance:'Unknown'});
  if(kind==='steps')next.tasks[0].completedSteps=[0];if(kind==='coaching')next.messages.push({id:'question',taskId:'existing',role:'user',text:'Explain the invariant',timestamp:day+'T07:00:00Z',intent:'hint',evidenceIds:[]});
  const p=createRevisionProposal(next,{...only,reschedule:true},day);assert.equal(p.revisionPlan!.entries[0].kind,'existing',kind);assert.deepEqual(p.allocations,next.studyBlocks);assert.equal(p.moves.length,0);
 }
});
test('a reschedule that cannot fit restores old reservations before planning another selected problem',()=>{
 const {s,a,input}=fixture();s.tasks=[{...recall(a.url),date:start}];s.studyBlocks=[{id:'old-slot',taskId:'existing',date:start,time:'07:00',minutes:45,continuation:false,buffer:false}];s.settings.weekdayMinutes=20;
 const before=structuredClone(s),p=createRevisionProposal(s,{...input,days:1,minutes:15,reschedule:true},day);
 assert(p.revisionPlan!.entries.every(e=>e.kind==='unplaced'));assert.deepEqual(p.allocations,before.studyBlocks);assert.deepEqual(s.tasks,before.tasks);assert.deepEqual(s.studyBlocks,before.studyBlocks);assert.throws(()=>applyRevisionProposal(s,p,day),/No new allocations/);
});
test('rescheduling releases allocated and unallocated effort exactly once',()=>{
 const {s,a,input}=fixture();s.settings.weekdayMinutes=60;s.settings.dsaRatio=1;s.tasks=[{...recall(a.url),date:start},{...recall('https://leetcode.com/problems/other/','protected'),type:'Practice',date:start,minutes:15}];s.studyBlocks=[{id:'partial',taskId:'existing',date:start,time:'07:00',minutes:10,continuation:false,buffer:false}];
 const p=createRevisionProposal(s,{...input,days:1,minutes:15,reschedule:true},day);assert.equal(p.revisionPlan!.entries[0].kind,'reuse');assert.equal(p.revisionPlan!.entries[1].kind,'unplaced');assert.equal(p.allocations!.filter(b=>b.taskId==='existing').reduce((n,b)=>n+b.minutes,0),45);
});

test('rescheduling keeps reserved buffer blocks within capacity and restores them on undo',()=>{
 const {s,a,input}=fixture();s.tasks=[{...recall(a.url),buffer:10}];s.studyBlocks=[{id:'work',taskId:'existing',date:s.tasks[0].date,time:'07:00',minutes:45,continuation:false,buffer:false},{id:'buffer',taskId:'existing',date:s.tasks[0].date,time:'07:45',minutes:10,continuation:true,buffer:true}];
 const before=structuredClone(s),p=createRevisionProposal(s,{...input,itemIds:[input.itemIds[0]],reschedule:true},day);assert.equal(p.moves[0].minutes,55);assert.equal(p.allocations!.filter(b=>b.buffer).reduce((n,b)=>n+b.minutes,0),10);assert.equal(p.allocations!.filter(b=>!b.buffer).reduce((n,b)=>n+b.minutes,0),45);
 applyRevisionProposal(s,p,day);assert.equal(s.tasks[0].buffer,10);undoRevisionProposal(s,p);assert.deepEqual(s.studyBlocks,before.studyBlocks);assert.deepEqual(s.tasks,before.tasks);
});
test('adjusted previews preserve the rescheduling choice unless it is explicitly changed',()=>{
 const {s,a,input}=fixture();s.tasks=[recall(a.url)];s.studyBlocks=[{id:'old',taskId:'existing',date:s.tasks[0].date,time:'07:00',minutes:45,continuation:false,buffer:false}];
 const p=createRevisionProposal(s,{...input,itemIds:[input.itemIds[0]],reschedule:true},day);s.proposals.push(p);
 const adjusted=adjustRevisionProposal(s,p,{start:'2026-10-22',days:3,minutes:15},day);assert.equal(adjusted.revisionPlan!.reschedule,true);assert.equal(adjusted.revisionPlan!.entries[0].kind,'reuse');
 const kept=adjustRevisionProposal(s,adjusted,{start:'2026-10-23',days:3,minutes:15,reschedule:false},day);assert.equal(kept.revisionPlan!.reschedule,undefined);assert.equal(kept.revisionPlan!.entries[0].kind,'existing');assert.deepEqual(kept.allocations,s.studyBlocks);
});
