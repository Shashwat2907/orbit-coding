import {test} from 'node:test';
import assert from 'node:assert/strict';
import {z} from 'zod';
import {moduleAt} from './fixtures/module-at.ts';
import {learningStorage,alice,bob} from './fixtures/learning-storage.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {addTrackedProblem} from '../lib/domain/problem-metadata.ts';
import * as domain from '../lib/domain/revision-lists.ts';
import {reconcile} from '../lib/domain/reconcile.ts';
import {indexWorkspace} from '../lib/domain/search.ts';
import type {Workspace} from '../lib/domain/types.ts';
class HttpError extends Error{status:number;constructor(status:number,message:string){super(message);this.status=status;}}
test('native list routes persist LC/CF bookmarks across reload, isolate owners, reject stale edits and survive sync',async()=>{
 const seed=initialWorkspace(),a=addTrackedProblem(seed,{url:'https://leetcode.com/problems/two-sum/',title:'Two Sum',notes:'Keep'},null).problem,b=addTrackedProblem(seed,{url:'https://codeforces.com/problemset/problem/1/A',title:'Theatre Square'},null).problem;
 seed._credentials={GEMINI_API_KEY:'sealed-fixture'};const f=await learningStorage('postgres',seed,initialWorkspace());
 const route=moduleAt<typeof import('../app/api/revision-lists/route.ts')>('app/api/revision-lists/route.ts',{'zod':{z},'@/lib/domain/revision-lists':domain,'@/lib/server/credentials':{publicState:(s:Workspace)=>{const copy=structuredClone(s);delete copy._credentials;return copy;}},'@/lib/server/store':{load:f.repository.load.bind(f.repository),save:async(owner:string,s:Workspace,revision:number)=>{s.revision++;indexWorkspace(s);if(!await f.repository.commit(owner,s,revision))throw Error('Concurrent root conflict');return s;}},'@/lib/server/http':{HttpError,version:z.number().int().positive(),owner:async(r:Request)=>r.headers.get('x-owner')||alice,body:(r:Request)=>r.json(),json:(v:unknown)=>Response.json(v),endpoint:async(run:()=>Promise<Response>)=>{try{return await run();}catch(e){return Response.json({error:String(e)},{status:e instanceof HttpError?e.status:e instanceof z.ZodError?400:422});}}}});
 const send=async(payload:Record<string,unknown>,owner=alice)=>route.POST(new Request('https://orbit.invalid/api/revision-lists',{method:'POST',headers:{'x-owner':owner},body:JSON.stringify({revision:1,...payload})}));
 try{
  assert.equal((await send({action:'create',name:'Foreign',problemId:a.id},bob)).status,404);
  const response=await send({action:'create',name:'Interview revisit',problemId:a.id}),saved=await response.json() as Workspace&{revisionListId:string};assert.equal(response.status,200);assert.equal(saved._credentials,undefined);const id=saved.revisionListId;
  assert.equal((await f.repository.load(bob))?.revisionLists,undefined);
  assert.equal((await send({action:'add',id,expectedVersion:1,problemId:b.id},bob)).status,404);
  const base=(await f.repository.load(alice))!,observed=structuredClone(base),fresh=structuredClone(base);fresh.problems[0].notes='Concurrent personal note';fresh.revision++;assert(await f.repository.commit(alice,fresh,base.revision));
  assert.equal((await send({action:'add',id,expectedVersion:1,problemId:b.id})).status,200); // root revision moved; selected list did not.
  assert.equal((await send({action:'rename',id,expectedVersion:1,name:'Stale',description:''})).status,409);
  let current=(await f.repository.load(alice))!,list=current.revisionLists![0];assert.equal(list.items.length,2);assert.equal(current.problems[0].notes,'Concurrent personal note');
  const item=list.items[0];assert.equal((await send({action:'note',id,expectedVersion:list.version,itemId:item.id,note:'Trace an edge case'})).status,200);
  current=(await f.repository.load(alice))!;list=current.revisionLists![0];assert.equal((await send({action:'move',id,expectedVersion:list.version,itemId:item.id,direction:'down'})).status,200);
  current=(await f.repository.load(alice))!;const merged=reconcile(base,observed,current);merged.revision++;assert(await f.repository.commit(alice,merged,current.revision));
  current=(await f.repository.load(alice))!;list=current.revisionLists![0];assert.equal(list.items[1].note,'Trace an edge case');assert.equal(current.tasks.length,0);assert.equal(current.attempts.length,0);assert.equal(current.problems.length,2);
  assert.equal((await send({action:'archive',id,expectedVersion:list.version})).status,200);current=(await f.repository.load(alice))!;list=current.revisionLists![0];assert(list.archivedAt);assert.equal((await send({action:'restore',id,expectedVersion:list.version})).status,200);
  assert.equal((await send({action:'create',name:' Bad ',unknown:true})).status,400);
  assert.equal((await send({action:'create',name:'x'.repeat(81)})).status,400);
 }finally{await f.close();}
});
