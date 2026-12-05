import {revisionMethods} from '../lib/domain/revision-exercise.ts';
import {recallOutcomes} from '../lib/domain/practice-schedule.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {updateLearningUnit,resourceProgress,taskResourceKind,isResourceLearningTask,learningUnitSchema,resourceUrl,type UnitDefinition} from '../lib/domain/resource-learning.ts';
import * as completion from '../lib/domain/task-completion.ts';
import {confirmTaskCompletion} from '../lib/domain/task-completion.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {learningStorage,alice,bob} from './fixtures/learning-storage.ts';
import {indexWorkspace,search} from '../lib/domain/search.ts';
import {reconcile} from '../lib/domain/reconcile.ts';
import {moduleAt} from './fixtures/module-at.ts';
import {z} from 'zod';
import type {Task,Workspace} from '../lib/domain/types';
const stamp='2026-10-19T08:00:00Z';
const task=():Task=>({id:'theory',track:'dsa',title:'Sliding window theory',topic:'Sliding Window',instructions:'Explain the invariant\nTrace a shrinking window',criteria:'Explain when a sliding window can shrink.',minimum:'Trace one example',resource:'https://example.org/lesson',resourceTitle:'Lesson source',minutes:30,buffer:0,date:'2026-10-19',status:'not_started',logged:0,notes:'Keep my notes',evidence:'',prerequisite:'',scope:'Core',type:'Theory',sourceRow:0});
const definition=():UnitDefinition=>({goal:'Explain the window invariant',example:'Expand right; shrink left until the invariant holds.',lessons:[{id:'l1',title:'Invariant',kind:'article',url:'https://example.org/invariant',chapter:'Chapter 1',summary:'My summary, not source text'},{id:'l2',title:'Walkthrough',kind:'video',url:'https://example.org/walkthrough?t=120',chapter:'02:00',summary:''}],recall:[{id:'q1',prompt:'Why can the left pointer move forward?'}],practice:[{id:'p1',title:'Practice the invariant',url:'https://leetcode.com/problems/minimum-size-subarray-sum/'}]});
function setup(){const t=task(),s=initialWorkspace();s.tasks=[t];s.attempts=[];s.problems=[];s.messages=[];s.sessions=[];s.jobs=[];updateLearningUnit(t,{action:'configure',definition:definition()},null,stamp);return {t,s};}
function change(t:Task,input:unknown){return updateLearningUnit(t,input,t.learningUnit!.version,stamp);}
test('theory resources, coding problems and development projects retain their own flows',()=>{
 const t=task();assert.equal(taskResourceKind(t),'resource');assert(isResourceLearningTask(t));for(const resource of ['https://leetcode.com/problems/two-sum/','https://codeforces.com/gym/104420/problem/C','https://codeforces.com/problemset/problem/1/A','https://cses.fi/problemset/task/1068/']){assert.equal(taskResourceKind({...t,resource}),'problem');assert.throws(()=>updateLearningUnit({...t,resource},{action:'configure',definition:definition()},null),/problem journal/);}
 assert(!isResourceLearningTask({...t,type:'Lab',resource:''}));assert(!isResourceLearningTask({...t,type:'Test',resource:''}));assert.equal(taskResourceKind({...t,resource:'https://leetcode.com/contest/weekly-contest-400/'}),'contest');assert(!isResourceLearningTask({...t,type:'Contest',resource:'https://leetcode.com/contest/weekly-contest-400/'}));
 assert(!isResourceLearningTask({...t,track:'web',type:'Project',resource:'https://github.com/owner/project'}));
 for(const link of ['javascript:alert(1)','data:text/plain,hi','https://key:secret@example.org/lesson'])assert(!resourceUrl.safeParse(link).success);
});
test('opening never marks a lesson studied; resume and recall survive explicit saves without a solve',()=>{
 const {t,s}=setup();change(t,{action:'lesson',lessonId:'l1',opened:true,resume:'Chapter 1, trace 2'});assert.equal(t.status,'not_started');assert.equal(resourceProgress(t.learningUnit).studied,0);
 change(t,{action:'lesson',lessonId:'l1',studied:true});assert.equal(t.status,'in_progress');assert.equal(resourceProgress(t.learningUnit).next?.id,'l2');assert.equal(t.learningUnit!.progress.l1.resume,'Chapter 1, trace 2');
 change(t,{action:'lesson',lessonId:'l2',studied:true});assert.throws(()=>confirmTaskCompletion(s,t,{confirmCriteria:true,assistance:'Independent',completionMode:'self_reported'}),/recall check/);
 change(t,{action:'answers',answers:{q1:'The source condition lets us discard every prefix that fails the invariant.'}});assert(resourceProgress(t.learningUnit).ready);
 assert.throws(()=>confirmTaskCompletion(s,t,{confirmCriteria:true,assistance:'Independent',completionMode:'captured'}),/self-reported/);
 confirmTaskCompletion(s,t,{confirmCriteria:true,assistance:'Independent',completionMode:'self_reported'},stamp);assert.equal(t.completion!.source,'self_reported');assert.deepEqual(t.completion!.evidenceIds,[]);assert.equal(s.attempts.length,0);assert.equal(s.problems.length,0);assert.equal(t.notes,'Keep my notes');
});
test('changed content clears only affected progress and reopens completed understanding',()=>{
 const {t,s}=setup();for(const l of t.learningUnit!.lessons)change(t,{action:'lesson',lessonId:l.id,studied:true});change(t,{action:'answers',answers:{q1:'Saved reasoning'}});confirmTaskCompletion(s,t,{confirmCriteria:true,assistance:'Independent',completionMode:'self_reported'});
 const d=definition();d.lessons.reverse();change(t,{action:'configure',definition:d});assert.equal(resourceProgress(t.learningUnit).studied,2);assert.equal(t.completion,undefined);assert.equal(t.status,'in_progress');
 d.lessons[0].url='https://example.org/new-source';d.recall[0].prompt='Explain a different invariant';change(t,{action:'configure',definition:d});assert.equal(resourceProgress(t.learningUnit).studied,1);assert.equal(t.learningUnit!.answers.q1,undefined);assert.equal(t.learningUnit!.progress.l1.studiedAt,stamp);
 const v=t.learningUnit!.version;assert.throws(()=>updateLearningUnit(t,{action:'answers',answers:{q1:'Stale answer'}},v-1),/another device/);assert.equal(t.learningUnit!.version,v);
});
test('unit validation rejects missing lessons, unknown progress IDs and duplicate item identifiers',()=>{
 const {t}=setup();for(const patch of [{lessons:[]},{recall:[]},{practice:[{id:'l1',title:'Duplicate',url:'https://example.org/p'}]}])assert.throws(()=>change(t,{action:'configure',definition:{...definition(),...patch}}));
 assert.throws(()=>change(t,{action:'answers',answers:{foreign:'A'}}),/not found/);assert.throws(()=>change(t,{action:'lesson',lessonId:'missing',studied:true}),/not found/);
 assert(!learningUnitSchema.safeParse({...t.learningUnit,progress:{foreign:{resume:'lost'}}}).success);
});
test('prerequisites still block completion, and unit answers become searchable without separate records',()=>{
 const {t,s}=setup();for(const l of t.learningUnit!.lessons)change(t,{action:'lesson',lessonId:l.id,studied:true});change(t,{action:'answers',answers:{q1:'A monotonic prefix can be discarded'}});t.prerequisite='missing';assert.throws(()=>confirmTaskCompletion(s,t,{confirmCriteria:true,assistance:'Independent',completionMode:'self_reported'}),/prerequisite/);
 indexWorkspace(s);assert(search(s,'monotonic prefix').some(x=>x.id===t.id&&x.kind==='task'));
});
test('owned resource route handles stale units, unrelated progress, foreign IDs and sheet-free lesson saves',async()=>{
 const {s,t}=setup(),f=await learningStorage('postgres',s,initialWorkspace());
 class HttpError extends Error{status:number;constructor(status:number,message:string){super(message);this.status=status;}}
 const route=moduleAt<typeof import('../app/api/resources/route.ts')>('app/api/resources/route.ts',{
  zod:{z},'@/lib/domain/resource-learning':{learningUnitAction:(await import('../lib/domain/resource-learning.ts')).learningUnitAction,updateLearningUnit},
  '@/lib/server/http':{HttpError,version:z.number().int().positive(),owner:async(r:Request)=>r.headers.get('X-Test-Owner')||alice,body:(r:Request)=>r.json(),json:(v:unknown)=>Response.json(v),endpoint:async(fn:()=>Promise<Response>)=>{try{return await fn();}catch(e){return Response.json({error:String(e)},{status:e instanceof HttpError?e.status:400});}}},
  '@/lib/server/store':{load:(id:string)=>f.repository.load(id),save:async(id:string,state:Workspace,rev:number)=>{assert(await f.repository.commit(id,state,rev));return (await f.repository.load(id))!;}},'@/lib/server/credentials':{publicState:(v:Workspace)=>v},
 });
 const send=(b:unknown,owner=alice)=>route.PATCH(new Request('http://orbit.invalid/api/resources',{method:'PATCH',headers:{'X-Test-Owner':owner},body:JSON.stringify(b)}));
 const body={id:t.id,revision:s.revision,expectedVersion:t.learningUnit!.version,expectedResource:t.resource,change:{action:'lesson',lessonId:'l1',opened:true,resume:'12:40'}};
 try{
  const concurrent=(await f.repository.load(alice))!;concurrent.tasks[0].notes='Another device saved notes';assert(await f.repository.commit(alice,concurrent,concurrent.revision));
  assert.equal((await send(body)).status,200);const loaded=(await f.repository.load(alice))!;assert.equal(loaded.tasks[0].learningUnit!.progress.l1.resume,'12:40');assert.equal(loaded.tasks[0].notes,'Another device saved notes');assert.equal(loaded.jobs.length,0);
  assert.equal((await send(body)).status,409);assert.equal((await send(body,bob)).status,404);assert.equal((await send({...body,owner:bob})).status,400);
  const read=await route.GET(new Request('http://orbit.invalid/api/resources?id=theory'));assert.equal(read.status,200);const response=await read.json() as {learningUnit:{progress:Record<string,{resume:string}>}};assert.equal(response.learningUnit.progress.l1.resume,'12:40');
  const observed=structuredClone(loaded),current=structuredClone(loaded);observed.tasks[0].logged=5;change(current.tasks[0],{action:'answers',answers:{q1:'New explanation'}});assert.equal(reconcile(loaded,observed,current).tasks[0].learningUnit!.answers.q1,'New explanation');
 }finally{await f.close();}
});

test('task completion must confirm the current unit version and saves no fabricated platform evidence',async()=>{
 const {t,s}=setup();for(const l of t.learningUnit!.lessons)change(t,{action:'lesson',lessonId:l.id,studied:true});change(t,{action:'answers',answers:{q1:'My recalled explanation'}});
 class HttpError extends Error{status:number;constructor(status:number,message:string){super(message);this.status=status;}}
 const route=moduleAt<typeof import('../app/api/tasks/route.ts')>('app/api/tasks/route.ts',{'zod':{z},'@/lib/domain/revision-exercise':{revisionMethods},'@/lib/domain/practice-schedule':{recallOutcomes},'@/lib/domain/task-completion':completion,'@/lib/domain/session-finish':{finishTaskSession:()=>{throw Error('No focus session expected.');}},
 '@/lib/server/http':{HttpError,version:z.number().int().positive(),owner:async()=>alice,body:(r:Request)=>r.json(),json:(v:unknown)=>Response.json(v),endpoint:async(fn:()=>Promise<Response>)=>{try{return await fn();}catch(e){return Response.json({error:String(e)},{status:e instanceof HttpError?e.status:400});}}},
 '@/lib/server/store':{load:async()=>structuredClone(s),save:async(_owner:string,next:Workspace)=>next},'@/lib/server/credentials':{publicState:(v:Workspace)=>v}});
 const input={revision:s.revision,id:t.id,status:'independent',confirmOutcome:true,confirmCriteria:true,completionMode:'self_reported',assistance:'Independent',expectedLearningVersion:t.learningUnit!.version};
 const send=(b:unknown)=>route.PATCH(new Request('http://orbit.invalid/api/tasks',{method:'PATCH',body:JSON.stringify(b)}));
 assert.equal((await send({...input,expectedLearningVersion:input.expectedLearningVersion-1})).status,409);const accepted=await send(input);assert.equal(accepted.status,200);const result=await accepted.json() as Workspace;assert.equal(result.tasks[0].completion!.resourceVersion,input.expectedLearningVersion);assert.equal(result.attempts.length,0);assert.equal(result.jobs.length,0);
});
