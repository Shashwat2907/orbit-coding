import {test} from 'node:test';
import assert from 'node:assert/strict';
import {z} from 'zod';
import * as resource from '../lib/domain/resource-learning.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {planningFingerprint,createProposal} from '../lib/domain/planning.ts';
import {dashboardNextTask,dashboardActivity} from '../lib/domain/dashboard.ts';
import {indexWorkspace,search} from '../lib/domain/search.ts';
import {learningStorage,alice,bob} from './fixtures/learning-storage.ts';
import {moduleAt} from './fixtures/module-at.ts';
import type {Workspace} from '../lib/domain/types';
const input={title:'Understand prefix sums',url:'https://example.org/prefix?chapter=2#example',kind:'article',track:'dsa',topic:'Prefix sums',notes:'Trace a range query'};
test('saved resources are unscheduled, searchable and never create coding solves or invalidate a plan',()=>{
 const s=initialWorkspace(),fingerprint=planningFingerprint(s),before=dashboardActivity(s,'2026-10-19'),next=dashboardNextTask(s,'2026-10-19');
 const id=resource.addSavedResource(s,input).resourceId,t=s.tasks.find(t=>t.id===id)!;
 assert.equal(t.date,'');assert.equal(t.scope,'Optional');assert.equal(t.sourceRow,0);assert.equal(t.minutes,0);assert.equal(t.savedResource?.kind,'article');assert.equal(t.resource,input.url);
 assert.equal(planningFingerprint(s),fingerprint);assert.deepEqual(dashboardActivity(s,'2026-10-19'),before);assert.deepEqual(dashboardNextTask(s,'2026-10-19'),next);
 t.logged=12;t.status='in_progress';assert.equal(planningFingerprint(s),fingerprint);
 indexWorkspace(s);assert(search(s,'prefix sums').some(x=>x.id===id&&x.kind==='task'));
 const proposal=createProposal(s,'2026-10-19','Synthetic check',true);assert(!proposal.moves.some(x=>x.taskId===id));assert(!proposal.allocations?.some(x=>x.taskId===id));
});
test('exact normalized source retries preserve the original notes, kind and progress',()=>{
 const s=initialWorkspace(),first=resource.addSavedResource(s,{...input,url:'https://EXAMPLE.org'});const duplicate=resource.addSavedResource(s,{...input,url:'https://example.org/',title:'Do not overwrite',notes:'Replacement',kind:'course'});
 assert.equal(duplicate.resourceId,first.resourceId);assert(duplicate.alreadySaved);assert.equal(s.tasks.length,1);assert.equal(s.tasks[0].notes,input.notes);assert.equal(s.tasks[0].title,input.title);assert.equal(s.tasks[0].savedResource?.kind,'article');
 resource.addSavedResource(s,{...input,url:'https://example.org/?chapter=2'});assert.equal(s.tasks.length,2);
});
test('resource validation rejects coding links, unsafe links, foreign fields and overflow',()=>{
 const s=initialWorkspace();for(const url of ['https://leetcode.com/problems/two-sum/','https://codeforces.com/problemset/problem/1/A','https://codeforces.com/contest/100/','javascript:alert(1)','https://user:password@example.org'])assert.throws(()=>resource.addSavedResource(s,{...input,url}));
 assert.throws(()=>resource.addSavedResource(s,{...input,title:' '}));assert.throws(()=>resource.addSavedResource(s,{...input,owner:bob}));assert.throws(()=>resource.addSavedResource(s,{...input,kind:'problem'}));assert.equal(s.tasks.length,0);
 resource.addSavedResource(s,input);s.tasks=Array.from({length:2000},(_,i)=>({...s.tasks[0],id:String(i)}));assert.throws(()=>resource.addSavedResource(s,{...input,url:'https://example.org/different'}),/limit/);
});
test('owned resource creation persists, retries safely and cannot inject another account',async()=>{
 const f=await learningStorage('postgres',initialWorkspace(),initialWorkspace());
 class HttpError extends Error{status:number;constructor(status:number,message:string){super(message);this.status=status;}}
 const route=moduleAt<typeof import('../app/api/resources/route.ts')>('app/api/resources/route.ts',{'zod':{z},'@/lib/domain/resource-learning':resource,
 '@/lib/server/http':{HttpError,version:z.number().int().positive(),owner:async(r:Request)=>r.headers.get('X-Test-Owner')||alice,body:(r:Request)=>r.json(),json:(v:unknown)=>Response.json(v),endpoint:async(fn:()=>Promise<Response>)=>{try{return await fn();}catch(e){return Response.json({error:String(e)},{status:e instanceof HttpError?e.status:400});}}},
 '@/lib/server/store':{load:(id:string)=>f.repository.load(id),save:async(id:string,state:Workspace,rev:number)=>{assert(await f.repository.commit(id,state,rev));return (await f.repository.load(id))!;}},'@/lib/server/credentials':{publicState:(v:Workspace)=>v}});
 const send=(body:unknown,owner=alice)=>route.POST(new Request('http://orbit.invalid/api/resources',{method:'POST',headers:{'X-Test-Owner':owner},body:JSON.stringify(body)}));
 try{const initial=(await f.repository.load(alice))!;const b={...input,revision:initial.revision};assert.equal((await send(b)).status,200);const stored=(await f.repository.load(alice))!;assert.equal(stored.tasks[0].resource,input.url);assert.equal(stored.jobs.length,0);
 const duplicate=await send({...b,notes:'Do not overwrite'});assert.equal(duplicate.status,200);assert.equal((await duplicate.json() as {alreadySaved:boolean}).alreadySaved,true);assert.equal((await f.repository.load(alice))!.revision,stored.revision);
 assert.equal((await send({...b,owner:bob})).status,400);assert.equal((await send({...b,revision:stored.revision+10})).status,409);assert.equal((await f.repository.load(bob))!.tasks.length,0);
 assert.equal((await send(b,bob)).status,200);assert.notEqual((await f.repository.load(bob))!.tasks[0].id,stored.tasks[0].id);assert.equal((await f.repository.load(alice))!.tasks[0].notes,input.notes);
 }finally{await f.close();}
});
