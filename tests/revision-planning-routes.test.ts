import {test} from 'node:test';
import assert from 'node:assert/strict';
import {z} from 'zod';
import {moduleAt} from './fixtures/module-at.ts';
import {learningStorage,alice,bob} from './fixtures/learning-storage.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {addTrackedProblem} from '../lib/domain/problem-metadata.ts';
import {changeRevisionList,RevisionListError} from '../lib/domain/revision-lists.ts';
import * as domain from '../lib/domain/revision-planning.ts';
import {today,addDays} from '../lib/domain/planning.ts';
import {indexWorkspace} from '../lib/domain/search.ts';
import {reconcile} from '../lib/domain/reconcile.ts';
import type {Workspace} from '../lib/domain/types.ts';
class HttpError extends Error{status:number;constructor(status:number,message:string){super(message);this.status=status;}}
test('native recall route persists preview/adjust/accept/undo, rejects foreign ownership and stale plans, and survives background sync',async t=>{
 t.mock.timers.enable({apis:['Date'],now:new Date('2026-11-06T05:00:00Z')});
 const seed=initialWorkspace();Object.assign(seed.settings,{weekdayMinutes:120,weekendMinutes:120,windows:{weekday:[{time:'07:00',minutes:120,label:'Morning'}],weekend:[{time:'07:00',minutes:120,label:'Morning'}]}});const a=addTrackedProblem(seed,{url:'https://leetcode.com/problems/two-sum/',title:'Two Sum'},null).problem,b=addTrackedProblem(seed,{url:'https://codeforces.com/problemset/problem/1/A',title:'Theatre Square'},null).problem,{list}=changeRevisionList(seed,{action:'create',name:'Recall',problemId:a.id});changeRevisionList(seed,{action:'add',id:list.id,expectedVersion:list.version,problemId:b.id});seed._credentials={GEMINI_API_KEY:'sealed'};
 const f=await learningStorage('postgres',seed,initialWorkspace());const route=moduleAt<typeof import('../app/api/revision-plans/route.ts')>('app/api/revision-plans/route.ts',{'zod':{z},'@/lib/domain/revision-planning':domain,'@/lib/domain/revision-lists':{RevisionListError},'@/lib/server/credentials':{publicState:(s:Workspace)=>{const copy=structuredClone(s);delete copy._credentials;return copy;}},'@/lib/server/store':{load:f.repository.load.bind(f.repository),save:async(owner:string,s:Workspace,revision:number)=>{s.revision++;indexWorkspace(s);if(!await f.repository.commit(owner,s,revision))throw Error('Concurrent root conflict');return s;}},'@/lib/server/http':{HttpError,version:z.number().int().positive(),owner:async(r:Request)=>r.headers.get('x-owner')||alice,body:(r:Request)=>r.json(),json:(v:unknown)=>Response.json(v),endpoint:async(run:()=>Promise<Response>)=>{try{return await run();}catch(e){return Response.json({error:String(e)},{status:e instanceof HttpError?e.status:e instanceof z.ZodError?400:422});}}}});
 const send=async(payload:Record<string,unknown>,owner=alice)=>route.POST(new Request('https://orbit.invalid/api/revision-plans',{method:'POST',headers:{'x-owner':owner},body:JSON.stringify({revision:1,...payload})}));const input={action:'create',listId:list.id,expectedVersion:list.version,itemIds:list.items.map(i=>i.id),start:addDays(today(),1),days:14,minutes:35};
 try{
  assert.equal((await send(input,bob)).status,404);let response=await send(input);assert.equal(response.status,200);let saved=await response.json() as Workspace&{revisionProposalId:string};let id=saved.revisionProposalId;assert.equal(saved._credentials,undefined);assert.equal(saved.tasks.length,0);
  assert.equal((await send({action:'accept',proposalId:id},bob)).status,404);
  response=await send({action:'adjust',proposalId:id,start:addDays(today(),2),days:21,minutes:30});assert.equal(response.status,200);saved=await response.json();id=saved.revisionProposalId;assert.equal(saved.tasks.length,0);assert.equal(saved.proposals[0].status,'rejected');
  const base=(await f.repository.load(alice))!,observed=structuredClone(base);let current=structuredClone(base);current.problems[0].notes='Background note retained';current.revision++;assert(await f.repository.commit(alice,current,base.revision));
  response=await send({action:'accept',proposalId:id});assert.equal(response.status,200,await response.clone().text());saved=await response.json();assert.equal(saved.tasks.length,2);assert.equal(saved.studyBlocks?.reduce((n,b)=>n+b.minutes,0),60);assert.equal(saved.jobs.length,0);assert.equal(saved.revisionLists![0].items.length,2);assert.equal(saved.setupAcknowledged,false);assert(saved.tasks.every(t=>t.sourceRow===0&&t.status==='not_started'));assert.equal(saved.problems[0].notes,'Background note retained');
  current=(await f.repository.load(alice))!;const merged=reconcile(base,observed,current);merged.revision++;assert(await f.repository.commit(alice,merged,current.revision));current=(await f.repository.load(alice))!;assert.equal(current.tasks.length,2);assert.equal(current.proposals.at(-1)?.status,'accepted');
  assert.equal((await send({action:'accept',proposalId:id})).status,409);response=await send({action:'undo',proposalId:id});assert.equal(response.status,200);saved=await response.json();assert.equal(saved.tasks.length,0);assert.equal(saved.studyBlocks?.length,0);assert.equal(saved.revisionLists![0].items.length,2);
  response=await send(input);saved=await response.json();id=saved.revisionProposalId;current=(await f.repository.load(alice))!;current.settings.absences.push(input.start);current.revision++;assert(await f.repository.commit(alice,current,current.revision-1));assert.equal((await send({action:'accept',proposalId:id})).status,409);assert.equal((await f.repository.load(alice))?.tasks.length,0);
  assert.equal((await send({action:'reject',proposalId:id})).status,200);assert.equal((await send({...input,reschedule:'yes'})).status,400);assert.equal((await send({...input,owner:bob})).status,400);assert.equal((await send({...input,itemIds:['foreign']})).status,400);assert.equal((await f.repository.load(bob))?.proposals.length,0);

  // Explicitly reschedule an existing allocated recall through the actual route.
  current=(await f.repository.load(alice))!;const originalDate=addDays(today(),-1),taskId=crypto.randomUUID();
  current.tasks=[{id:taskId,title:'Recall Two Sum',track:'dsa',topic:'Array',instructions:'Explain and trace the invariant',criteria:'Reproduce the method',minimum:'Trace once',resource:a.url,resourceTitle:a.title,minutes:35,buffer:0,date:originalDate,status:'not_started',logged:0,notes:'Keep native notes',evidence:'',prerequisite:'',scope:'Core',type:'Revision',sourceRow:0}];
  current.studyBlocks=[{id:'old-slot',taskId,date:originalDate,time:'07:00',minutes:35,continuation:false,buffer:false}];current.revision++;assert(await f.repository.commit(alice,current,current.revision-1));
  response=await send({...input,itemIds:[list.items[0].id],reschedule:true});assert.equal(response.status,200);saved=await response.json();id=saved.revisionProposalId;
  assert.equal(saved.proposals.find(p=>p.id===id)!.revisionPlan!.reschedule,true);assert.equal(saved.tasks[0].date,originalDate);
  response=await send({action:'accept',proposalId:id});assert.equal(response.status,200,await response.clone().text());saved=await response.json();assert.equal(saved.tasks.length,1);assert.equal(saved.tasks[0].id,taskId);assert.equal(saved.tasks[0].date,saved.proposals.find(p=>p.id===id)!.moves[0].to);assert.notEqual(saved.tasks[0].date,originalDate);assert(!saved.settings.absences.includes(saved.tasks[0].date));assert.equal(saved.tasks[0].notes,'Keep native notes');assert.equal(saved.revisionLists![0].items.length,2);assert.equal(saved.attempts.length,0);assert.equal(saved.jobs.length,0);
  assert.equal((await f.repository.load(alice))!.proposals.find(p=>p.id===id)!.revisionPlan!.reschedule,true);
  response=await send({action:'undo',proposalId:id});assert.equal(response.status,200);saved=await response.json();assert.equal(saved.tasks[0].date,originalDate);assert.equal(saved.studyBlocks![0].id,'old-slot');assert.equal(saved.tasks[0].notes,'Keep native notes');assert.equal(saved.revisionLists![0].items.length,2);
 }finally{await f.close();}
});
