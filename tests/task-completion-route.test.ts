import {revisionMethods} from '../lib/domain/revision-exercise.ts';
import {recallOutcomes} from '../lib/domain/practice-schedule.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {z} from 'zod';
import {moduleAt} from './fixtures/module-at.ts';
import {learningStorage,alice,bob} from './fixtures/learning-storage.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import * as finishing from '../lib/domain/session-finish.ts';
import * as completion from '../lib/domain/task-completion.ts';
import type {Task,Workspace} from '../lib/domain/types.ts';

async function fixture(paused=false){
 const state=initialWorkspace();
 state.tasks=[{id:'task',date:'2026-11-04',track:'dsa',status:'in_progress',title:'Recall Two Sum',resource:'https://leetcode.com/problems/two-sum/',notes:'My invariant',evidence:'',completedSteps:[],logged:5,prerequisite:'',instructions:'Explain\nTrace',criteria:'Reproduce the invariant',minutes:30,topic:'Hash maps',minimum:'Trace the invariant',resourceTitle:'Two Sum',buffer:0,scope:'Core',type:'Revision',sourceRow:0} satisfies Task];
 state.sessions=[{id:'focus',taskId:'task',startedAt:new Date(Date.now()-180000).toISOString(),resumedAt:paused?null:new Date(Date.now()-60000).toISOString(),pausedAt:paused?new Date(Date.now()-30000).toISOString():null,endedAt:null,seconds:120}];
 const f=await learningStorage('postgres',state,initialWorkspace());let writes=0;
 class Conflict extends Error{};class HttpError extends Error{status:number;constructor(status:number,message:string){super(message);this.status=status;}}
 const dependencies={
  '@/lib/server/http':{HttpError,version:z.number().int().positive(),body:(r:Request)=>r.json(),owner:async(r:Request)=>r.headers.get('x-owner')||alice,json:(v:unknown)=>Response.json(v),endpoint:async(run:()=>Promise<Response>)=>{try{return await run();}catch(e){return Response.json({error:e instanceof Error?e.message:'Failed',...(e instanceof Conflict?{code:'workspace_conflict'}:{})},{status:e instanceof Conflict?409:e instanceof HttpError?e.status:422});}}},
  '@/lib/server/store':{load:f.repository.load.bind(f.repository),save:async(owner:string,s:Workspace,revision:number)=>{s.revision=revision+1;if(!await f.repository.commit(owner,s,revision))throw new Conflict('Progress changed.');writes++;return s;}},
  '@/lib/server/credentials':{publicState:(s:Workspace)=>{const p=structuredClone(s);delete p._credentials;delete p._extensionDevices;return p;}},
  '@/lib/domain/revision-exercise':{revisionMethods},'@/lib/domain/practice-schedule':{recallOutcomes},'@/lib/domain/task-completion':completion,'@/lib/domain/session-finish':finishing,zod:{z},
 };
 const route=moduleAt<typeof import('../app/api/tasks/route.ts')>('app/api/tasks/route.ts',dependencies);
 const before=(s:Workspace)=>({notes:s.tasks[0].notes,evidence:s.tasks[0].evidence,status:s.tasks[0].status,completedSteps:s.tasks[0].completedSteps||[]});
 const input={revision:state.revision,id:'task',status:'independent',confirmOutcome:true,confirmCriteria:true,completionMode:'self_reported',assistance:'Independent',expectedRecord:before(state),expectedSessionId:'focus',closingReflection:'Rebuild the hash map from memory.'};
 return {...f,dependencies,input,before,route,writes:()=>writes,send:(patch:Record<string,unknown>={},owner=alice)=>route.PATCH(new Request('http://orbit.invalid/api/tasks',{method:'PATCH',headers:{'x-owner':owner},body:JSON.stringify({...input,...patch})}))};
}
test('confirming a task closes its focus and saves the reflection in the same durable commit',async()=>{
 const f=await fixture();try{
  const response=await f.send();assert.equal(response.status,200);const saved=(await f.repository.load(alice))!;
  assert.equal(saved.tasks[0].status,'independent');assert.equal(saved.tasks[0].completion?.source,'self_reported');
  assert(saved.sessions[0].endedAt,'A completed task must not leave its timer running.');assert.equal(saved.sessions[0].resumedAt,null);
  assert.equal(saved.sessions[0].reflection,f.input.closingReflection);assert.equal(saved.tasks[0].notes,'My invariant\n'+f.input.closingReflection);assert.equal(saved.tasks[0].logged,8);assert.equal(f.writes(),1);
  const duplicate=await f.send();assert.equal(duplicate.status,422);assert.equal((await f.repository.load(alice))!.tasks[0].logged,8);
 }finally{await f.close();}
});

test('paused focus completion logs only its recorded time and leaves the planned date unchanged',async()=>{
 const f=await fixture(true);try{
  assert.equal((await f.send({notes:'Updated notes',completedSteps:[0,1],assistance:'Assisted',status:'assisted'})).status,200);
  const saved=(await f.repository.load(alice))!;assert.equal(saved.tasks[0].logged,7);assert.equal(saved.tasks[0].date,'2026-11-04');assert.equal(saved.tasks[0].notes,'Updated notes\n'+f.input.closingReflection);assert.deepEqual(saved.tasks[0].completedSteps,[0,1]);assert.equal(saved.sessions[0].seconds,120);assert.equal(saved.sessions[0].assistance,'Assisted');assert.equal(saved.attempts.length,0);
 }finally{await f.close();}
});
test('completion does not finish a replaced focus session or save a reflection against a closed timer',async()=>{
 for(const replacement of [true,false]){
  const f=await fixture();try{
   const before=(await f.repository.load(alice))!;before.sessions[0].endedAt=new Date().toISOString();before.sessions[0].resumedAt=null;
   if(replacement)before.sessions.push({...before.sessions[0],id:'new-focus',endedAt:null,resumedAt:new Date().toISOString()});
   before.revision++;assert(await f.repository.commit(alice,before,before.revision-1));
   assert.equal((await f.send({revision:before.revision})).status,409);const saved=(await f.repository.load(alice))!;
   assert.equal(saved.tasks[0].status,'in_progress');assert.equal(saved.tasks[0].notes,'My invariant');assert.equal(saved.tasks[0].logged,5);assert.equal(f.writes(),0);if(replacement)assert.equal(saved.sessions.at(-1)?.endedAt,null);
  }finally{await f.close();}
 }
});
test('failed criteria, old records and other owners cannot close a focus session',async()=>{
 const f=await fixture();try{
  assert.equal((await f.send({confirmCriteria:false})).status,422);
  assert.equal((await f.send({expectedRecord:{...f.input.expectedRecord,notes:'stale'}})).status,422);
  assert.equal((await f.send({expectedSessionId:undefined})).status,409);
  assert.equal((await f.send({},bob)).status,422);
  const saved=(await f.repository.load(alice))!;assert.equal(saved.sessions[0].endedAt,null);assert.equal(saved.tasks[0].status,'in_progress');assert.equal(saved.tasks[0].notes,'My invariant');assert.equal(f.writes(),0);
 }finally{await f.close();}
});
test('a task without focus can still complete, and another task’s open timer is untouched',async()=>{
 const f=await fixture();try{
  const state=(await f.repository.load(alice))!;state.tasks.push({...state.tasks[0],id:'other'});state.sessions[0].taskId='other';state.revision++;assert(await f.repository.commit(alice,state,state.revision-1));
  assert.equal((await f.send({revision:state.revision,expectedSessionId:null,closingReflection:undefined})).status,200);
  const saved=(await f.repository.load(alice))!;assert.equal(saved.tasks[0].status,'independent');assert.equal(saved.tasks[1].status,'in_progress');assert.equal(saved.sessions[0].endedAt,null);assert.equal(saved.tasks[0].logged,5);
 }finally{await f.close();}
});

test('standalone finish retains its behavior, records assistance and cannot add time twice',async()=>{
 const f=await fixture();try{
  const route=moduleAt<typeof import('../app/api/sessions/route.ts')>('app/api/sessions/route.ts',{...f.dependencies,'@/lib/domain/session-start':{startTaskSession:()=>{throw Error('No start expected');}}});
  const send=(revision:number)=>route.POST(new Request('http://orbit.invalid/api/sessions',{method:'POST',body:JSON.stringify({revision,action:'finish',sessionId:'focus',assistance:'Assisted',reflection:'Check overflow next.'})}));
  assert.equal((await send(1)).status,200);const saved=(await f.repository.load(alice))!;
  assert.equal(saved.tasks[0].status,'in_progress');assert.equal(saved.tasks[0].logged,8);assert.equal(saved.tasks[0].notes,'My invariant\nCheck overflow next.');assert.equal(saved.sessions[0].assistance,'Assisted');
  assert.equal((await send(saved.revision)).status,422);assert.equal((await f.repository.load(alice))!.tasks[0].logged,8);
 }finally{await f.close();}
});

test('captured completion keeps accepted evidence and records session assistance without inventing another solve',async()=>{
 const f=await fixture();try{
  const state=(await f.repository.load(alice))!;state.attempts.push({id:'accepted',provider:'leetcode',providerId:'123456',title:'Two Sum',problemUrl:state.tasks[0].resource,verdict:'Accepted',language:'cpp',timestamp:new Date().toISOString(),assistance:'Unknown',taskId:'task',sessionId:'focus'});state.revision++;assert(await f.repository.commit(alice,state,state.revision-1));
  assert.equal((await f.send({revision:state.revision,completionMode:'captured'})).status,200);const saved=(await f.repository.load(alice))!;
  assert.deepEqual(saved.tasks[0].completion?.evidenceIds,['accepted']);assert.equal(saved.tasks[0].completion?.source,'captured_and_confirmed');assert.equal(saved.attempts.length,1);assert.equal(saved.attempts[0].assistance,'Independent');assert.equal(saved.jobs.length,0);assert(saved.sessions[0].endedAt);
 }finally{await f.close();}
});
test('a rejected concurrent save leaves both timer and outcome unchanged, then a guarded retry records them once',async()=>{
 const f=await fixture();try{
  const state=(await f.repository.load(alice))!;state.identity!.name='Unrelated edit';state.revision++;assert(await f.repository.commit(alice,state,state.revision-1));
  assert.equal((await f.send()).status,409);let saved=(await f.repository.load(alice))!;assert.equal(saved.tasks[0].status,'in_progress');assert.equal(saved.tasks[0].logged,5);assert.equal(saved.sessions[0].endedAt,null);assert.equal(saved.tasks[0].notes,'My invariant');
  assert.equal((await f.send({revision:saved.revision})).status,200);saved=(await f.repository.load(alice))!;assert.equal(saved.tasks[0].logged,8);assert.equal(saved.identity?.name,'Unrelated edit');assert.equal(f.writes(),1);
 }finally{await f.close();}
});

test('a freshly guarded request cannot rewrite an already completed outcome',async()=>{
 const f=await fixture();try{
  assert.equal((await f.send()).status,200);const before=(await f.repository.load(alice))!,outcome=structuredClone(before.tasks[0].completion);
  const r=await f.send({revision:before.revision,expectedRecord:f.before(before),expectedSessionId:null,closingReflection:'',assistance:'Assisted',status:'assisted'});
  assert.notEqual(r.status,200);const after=(await f.repository.load(alice))!;assert.deepEqual(after.tasks[0].completion,outcome);assert.equal(after.tasks[0].status,'independent');assert.equal(f.writes(),1);
 }finally{await f.close();}
});

test('standalone finish commits note edits, steps, reflection and time together, with a stale-task guard',async()=>{
 const f=await fixture();try{
  const route=moduleAt<typeof import('../app/api/sessions/route.ts')>('app/api/sessions/route.ts',{...f.dependencies,'@/lib/domain/session-start':{startTaskSession:()=>{throw Error('No start expected');}}});
  const send=(expectedRecord:unknown)=>route.POST(new Request('http://orbit.invalid/api/sessions',{method:'POST',body:JSON.stringify({revision:1,action:'finish',sessionId:'focus',assistance:'Assisted',reflection:'Review collisions.',taskDraft:{notes:'New invariant',completedSteps:[0],expectedRecord}})}));
  assert.notEqual((await send({...f.input.expectedRecord,notes:'Outdated notes'})).status,200);let saved=(await f.repository.load(alice))!;assert.equal(saved.tasks[0].notes,'My invariant');assert.equal(saved.sessions[0].endedAt,null);assert.equal(f.writes(),0);
  assert.equal((await send(f.input.expectedRecord)).status,200);saved=(await f.repository.load(alice))!;assert.equal(saved.tasks[0].notes,'New invariant\nReview collisions.');assert.deepEqual(saved.tasks[0].completedSteps,[0]);assert.equal(saved.tasks[0].status,'in_progress');assert(saved.sessions[0].endedAt);assert.equal(saved.tasks[0].logged,8);assert.equal(f.writes(),1);
 }finally{await f.close();}
});

test('pause and resume accrue only running intervals, with no double finish',async()=>{
 const f=await fixture();try{
  const route=moduleAt<typeof import('../app/api/sessions/route.ts')>('app/api/sessions/route.ts',{...f.dependencies,'@/lib/domain/session-start':{startTaskSession:()=>{throw Error('No start expected');}}});
  const send=(action:string,revision:number)=>route.POST(new Request('http://orbit.invalid/api/sessions',{method:'POST',body:JSON.stringify({revision,action,sessionId:'focus'})}));
  assert.equal((await send('pause',1)).status,200);let s=(await f.repository.load(alice))!;const seconds=s.sessions[0].seconds;assert(seconds>=180&&seconds<185);assert.equal(s.sessions[0].resumedAt,null);
  assert.equal((await send('pause',s.revision)).status,200);s=(await f.repository.load(alice))!;assert.equal(s.sessions[0].seconds,seconds);
  assert.equal((await send('resume',s.revision)).status,200);s=(await f.repository.load(alice))!;assert(s.sessions[0].resumedAt);assert.equal((await send('resume',s.revision)).status,422);
  assert.equal((await send('finish',s.revision)).status,200);s=(await f.repository.load(alice))!;assert.equal(s.tasks[0].status,'in_progress');assert.equal(s.tasks[0].logged,8);assert.equal((await send('finish',s.revision)).status,422);
 }finally{await f.close();}
});

test('an optimistic conflict rolls back the entire standalone finish draft and rejects draft writes on pause',async()=>{
 const f=await fixture();try{
  const route=moduleAt<typeof import('../app/api/sessions/route.ts')>('app/api/sessions/route.ts',{...f.dependencies,'@/lib/domain/session-start':{startTaskSession:()=>{throw Error('No start expected');}}});
  const taskDraft={notes:'Draft kept',completedSteps:[1],expectedRecord:f.input.expectedRecord};const send=(action:string,revision:number)=>route.POST(new Request('http://orbit.invalid/api/sessions',{method:'POST',body:JSON.stringify({revision,action,sessionId:'focus',reflection:'Saved together.',taskDraft})}));
  assert.equal((await send('pause',1)).status,422);let s=(await f.repository.load(alice))!;s.identity!.name='Unrelated edit';s.revision++;assert(await f.repository.commit(alice,s,s.revision-1));
  assert.equal((await send('finish',1)).status,409);s=(await f.repository.load(alice))!;assert.equal(s.tasks[0].notes,'My invariant');assert.equal(s.tasks[0].logged,5);assert.equal(s.sessions[0].endedAt,null);assert.equal(f.writes(),0);
  assert.equal((await send('finish',s.revision)).status,200);s=(await f.repository.load(alice))!;assert.equal(s.tasks[0].notes,'Draft kept\nSaved together.');assert.equal(s.tasks[0].logged,8);assert.equal(f.writes(),1);
 }finally{await f.close();}
});

test('a calendar revision exercise records explicit self-report without a new submission or a running timer',async()=>{
 const f=await fixture();
 try{
  const state=(await f.repository.load(alice))!;
  state.sessions=[];
  state.practiceReviews={'leetcode:two-sum':{version:1,intervalDays:3,due:'2026-11-04',enrolledAt:'2026-11-01T00:00:00.000Z'}};
  state.revision++;
  assert(await f.repository.commit(alice,state,state.revision-1));
  const payload={revision:state.revision,expectedSessionId:null,closingReflection:'',revisionExercise:{method:'trace',outcome:'confident'}};
  assert.equal((await f.send({...payload,assistance:'Assisted'})).status,422);
  assert.equal((await f.send({...payload,status:'in_progress'})).status,422);
  assert.equal((await f.send(payload)).status,200);
  const saved=(await f.repository.load(alice))!;
  assert.equal(saved.attempts.length,0);
  assert.deepEqual(saved.tasks[0].completion?.revisionExercise,payload.revisionExercise);
  assert.equal(saved.tasks[0].completion?.source,'self_reported');
  assert.deepEqual(saved.tasks[0].completion?.evidenceIds,[]);
  assert.equal(saved.practiceReviews?.['leetcode:two-sum'].intervalDays,6);
  assert.equal(saved.practiceReviews?.['leetcode:two-sum'].lastRecall?.method,'trace');
 }finally{await f.close();}
});
