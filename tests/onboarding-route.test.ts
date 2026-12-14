import {test} from 'node:test';
import assert from 'node:assert/strict';
import {z} from 'zod';
import {moduleAt} from './fixtures/module-at.ts';
import {learningStorage,alice,bob} from './fixtures/learning-storage.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import * as domain from '../lib/domain/onboarding.ts';
import * as policy from '../lib/auth/policy.ts';
import type {Workspace} from '../lib/domain/types.ts';
class Conflict extends Error{}
test('new-account onboarding persists through owned Postgres, guards conflicts and keeps setup separate from learning',async()=>{
 const storage=await learningStorage('postgres',initialWorkspace(),initialWorkspace());const before=process.env.ORBIT_APP_ORIGIN;process.env.ORBIT_APP_ORIGIN='https://orbit.invalid';
 const route=moduleAt<typeof import('../app/api/onboarding/route.ts')>('app/api/onboarding/route.ts',{'zod':{z},'@/lib/auth/policy':policy,'@/lib/domain/onboarding':domain,'@/lib/server/credentials':{seal:async(value:string)=>'sealed:'+value},'@/lib/server/store':{Conflict,load:storage.repository.load.bind(storage.repository),save:async(owner:string,state:Workspace,revision:number)=>{state.revision++;if(!await storage.repository.commit(owner,state,revision))throw new Conflict('Stale save');return state;}},'@/lib/server/http':{version:z.number().int().positive(),body:(r:Request)=>r.json(),owner:async(r:Request)=>{const owner=r.headers.get('x-test-owner');if(!owner)throw Error('Sign in');return owner;},json:(value:unknown,status=200)=>Response.json(value,{status}),endpoint:async(run:()=>Promise<Response>)=>{try{return await run();}catch(error){return Response.json({error:String(error)},{status:error instanceof Conflict?409:422});}}}},{process:{env:{ORBIT_APP_ORIGIN:'https://orbit.invalid'}}});
 const send=async(input:Record<string,unknown>,owner=alice,origin='https://orbit.invalid')=>route.POST(new Request('https://orbit.invalid/api/onboarding',{method:'POST',headers:{origin,'x-test-owner':owner},body:JSON.stringify({revision:(await storage.repository.load(owner))!.revision,...input})}));
 try{
  assert.equal((await send({action:'finish'})).status,422);
  assert.equal((await send({action:'profile',profile:{name:'Learner',weekdayMinutes:30,weekendMinutes:60}},alice,'https://evil.invalid')).status,403);
  let response=await send({action:'profile',profile:{name:'Learner',leetcode:'learner',weekdayMinutes:30,weekendMinutes:60}});assert.equal(response.status,200);
  assert.equal((await storage.repository.load(bob))!.identity?.name,'Your workspace');
  assert.equal((await send({action:'profile',revision:1,profile:{name:'Stale',weekdayMinutes:30,weekendMinutes:60}})).status,409);
  response=await send({action:'intelligence',consent:true,key:'synthetic-key-long-enough'});assert.equal(response.status,422);assert(!JSON.stringify(await response.json()).includes('synthetic-key'));
  response=await send({action:'intelligence',consent:true});assert.equal(response.status,200);const intelligence=await response.json() as {aiConsent:boolean;keySaved:boolean};assert.equal(intelligence.aiConsent,true);assert.equal(intelligence.keySaved,false);
  response=await send({action:'finish'});assert.equal(response.status,200);const first=(await storage.repository.load(alice))!;
  assert(first.onboarding?.completedAt);assert.equal(first.setupAcknowledged,false);assert.equal(first.problems.length,0);assert.equal(first.attempts.length,0);assert.equal(first.proposals.length,0);
  await send({action:'finish'});assert.equal((await storage.repository.load(alice))!.revision,first.revision);
 }finally{if(before===undefined)delete process.env.ORBIT_APP_ORIGIN;else process.env.ORBIT_APP_ORIGIN=before;await storage.close();}
});
