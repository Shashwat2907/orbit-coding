import {test} from 'node:test';
import assert from 'node:assert/strict';
import {z} from 'zod';
import {moduleAt} from './fixtures/module-at.ts';
import {learningStorage,alice,bob} from './fixtures/learning-storage.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import * as metadata from '../lib/domain/problem-metadata.ts';
import {refreshMetadata} from '../lib/server/problem-metadata.ts';
import * as history from '../lib/domain/problem-history.ts';
import * as editorial from '../lib/domain/editorial.ts';
import * as evidence from '../lib/domain/learning-evidence.ts';
import * as companies from '../lib/domain/company-tags.ts';
import * as tracker from '../lib/domain/tracker-query.ts';
import * as queue from '../lib/domain/learning-queue.ts';
import * as targets from '../lib/domain/attempt-target.ts';
import * as difficulty from '../lib/domain/personal-difficulty.ts';
import {indexWorkspace,search} from '../lib/domain/search.ts';
import type {Workspace} from '../lib/domain/types.ts';
class HttpError extends Error{status:number;constructor(status:number,message:string){super(message);this.status=status;}}
test('native tracker create, personal topics, refresh, duplicate and owner boundaries persist through real storage',async()=>{
 const state=initialWorkspace();state._credentials={GEMINI_API_KEY:'sealed-fixture'};
 const f=await learningStorage('postgres',state,initialWorkspace());let beforeMetadata:(()=>Promise<void>)|undefined;
 const fetcher=async()=>{await beforeMetadata?.();beforeMetadata=undefined;return {title:'Two Sum',tags:['Array','Hash Table'],difficulty:'Easy'};};
 const modules={
  '@/lib/domain/problem-metadata':metadata,'@/lib/server/problem-metadata':{fetchProblemMetadata:fetcher,refreshMetadata:(problems:Workspace['problems'])=>refreshMetadata(problems,{fetcher})},
  '@/lib/server/http':{HttpError,version:z.number().int().positive(),body:(r:Request)=>r.json(),owner:async(r:Request)=>r.headers.get('x-test-owner')||alice,json:(v:unknown)=>Response.json(v),endpoint:async(run:()=>Promise<Response>)=>{try{return await run();}catch(e){return Response.json({error:String(e)},{status:e instanceof HttpError?e.status:422});}}},
  '@/lib/server/store':{load:f.repository.load.bind(f.repository),save:async(owner:string,s:Workspace,revision:number)=>{s.revision=revision+1;indexWorkspace(s);if(!await f.repository.commit(owner,s,revision))throw new Error('Stale write');return s;},readCode:()=>{throw Error('No submitted code in manual tracking');}},
  '@/lib/server/learning-reads':{readTracker:f.reader.tracker.bind(f.reader),readAttempt:f.reader.attempt.bind(f.reader)},
  '@/lib/server/credentials':{publicState:(s:Workspace)=>{const copy=structuredClone(s);delete copy._credentials;delete copy._extensionDevices;return copy;}},
  '@/lib/domain/editorial':editorial,'@/lib/domain/learning-evidence':evidence,'@/lib/domain/company-tags':companies,'@/lib/domain/problem-history':history,'@/lib/domain/tracker-query':tracker,'@/lib/domain/learning-queue':queue,'@/lib/domain/attempt-target':targets,'@/lib/domain/personal-difficulty':difficulty,'zod':{z},
 };
 const route=moduleAt<typeof import('../app/api/tracker/route.ts')>('app/api/tracker/route.ts',modules);
 const send=async(input:Record<string,unknown>,method:'POST'|'PATCH'='POST',owner=alice)=>{
  const s=(await f.repository.load(owner))!;return route[method](new Request('https://orbit.invalid/api/tracker',{method,headers:{'x-test-owner':owner},body:JSON.stringify({revision:s.revision,...input})}));
 };
 try{
  assert.equal((await send({action:'create',url:'http://localhost/private'})).status,422);
  const response=await send({action:'create',url:'https://leetcode.com/problems/two-sum/',notes:'Keep my trace',personalTopics:['Recall']});assert.equal(response.status,200);const saved=await response.json() as Workspace&{trackedProblemId:string};assert.equal(saved._credentials,undefined);const id=saved.trackedProblemId;
  assert.equal(saved.attempts.length,0);assert.equal(saved.tasks.length,0);assert.deepEqual(saved.problems[0].platformTags,['Array','Hash Table']);
  const duplicate=await (await send({action:'create',url:'https://leetcode.com/problems/two-sum/description/',notes:'Do not overwrite'})).json() as {alreadyTracked:boolean};assert.equal(duplicate.alreadyTracked,true);assert.equal((await f.repository.load(alice))!.problems[0].notes,'Keep my trace');
  assert.equal((await send({id,personalTopics:['My new topic'],expectedTopics:['Recall']},'PATCH')).status,200);
  assert.equal((await send({id,personalTopics:['Stale'],expectedTopics:['Recall']},'PATCH')).status,409);
  assert.equal((await send({action:'refresh_metadata',ids:[id]},'POST',bob)).status,404);assert.equal((await f.repository.load(bob))!.problems.length,0);
  assert.equal((await send({action:'refresh_metadata',ids:[id]})).status,200);
  // Note writes require the exact baseline, including an intentional clear.
  assert.equal((await send({id,notes:'Blind overwrite'},'PATCH')).status,400);
  assert.equal((await send({id,notes:'Stale overwrite',expectedNotes:'Wrong baseline'},'PATCH')).status,409);
  assert.equal((await f.repository.load(alice))!.problems[0].notes,'Keep my trace');
  assert.equal((await send({id,notes:'My new trace',expectedNotes:'Keep my trace'},'PATCH')).status,200);
  assert.equal((await send({id,notes:'Older device',expectedNotes:'Keep my trace'},'PATCH')).status,409);
  assert.equal((await f.repository.load(alice))!.problems[0].notes,'My new trace');
  assert.equal((await send({id,notes:'',expectedNotes:'My new trace'},'PATCH')).status,200);
  assert.equal((await send({id,notes:'Keep my trace',expectedNotes:''},'PATCH')).status,200);
  const reopened=(await f.repository.load(alice))!;assert.deepEqual(reopened.problems[0].personalTopics,['My new topic']);assert.equal(reopened.problems[0].notes,'Keep my trace');assert.equal(search(reopened,'My new topic')[0].id,id);
  const read=await route.GET(new Request('https://orbit.invalid/api/tracker?topic=Hash%20Table&kind=problems'));assert.equal((await read.json() as {total:number}).total,1);
  // An unrelated edit during lookup must survive append-only creation.
  beforeMetadata=async()=>{const s=(await f.repository.load(alice))!;s.problems[0].notes='Concurrent note';s.revision++;assert(await f.repository.commit(alice,s,s.revision-1));};
  const created=await send({action:'create',url:'https://leetcode.com/problems/three-sum/'});assert.equal(created.status,200);assert.equal((await f.repository.load(alice))!.problems[0].notes,'Concurrent note');assert.equal((await f.repository.load(alice))!.problems.length,2);
 }finally{await f.close();}
});
