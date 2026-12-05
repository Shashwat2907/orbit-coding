import {test} from 'node:test';
import assert from 'node:assert/strict';
import {publicWorkerOwners} from '../lib/server/public-worker-owners.ts';
import {workerConfiguration} from '../lib/server/worker-config.ts';
import {runWorker,type WorkerDependencies} from '../lib/server/worker-loop.ts';
const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002';
test('public background admission uses verified non-anonymous Auth membership and skips banned users',async()=>{
 const confirmed='2026-10-20T00:00:00Z',env={ORBIT_PUBLIC_SIGNUP_ENABLED:'1'};
 const owners=await publicWorkerOwners(env,new AbortController().signal,async()=>({users:[{id:a,email_confirmed_at:confirmed},{id:b,is_anonymous:true,email_confirmed_at:confirmed},{id:b},{id:b,email_confirmed_at:confirmed,banned_until:'2099-01-01T00:00:00Z'}]}));
 assert.deepEqual(owners,[a]);
 await assert.rejects(publicWorkerOwners({},new AbortController().signal,async()=>({users:[]})),/disabled/);
});
test('directory discovery is paginated, deduplicated, cancellable and bounded',async()=>{
 let calls=0;const env={ORBIT_PUBLIC_SIGNUP_ENABLED:'1'},controller=new AbortController();
 const result=await publicWorkerOwners(env,controller.signal,async page=>{calls++;return page===1?{users:[{id:a,email_confirmed_at:'x'}],nextPage:2}:{users:[{id:a,email_confirmed_at:'x'},{id:b,email_confirmed_at:'x'}]};});assert.equal(calls,2);assert.deepEqual(new Set(result),new Set([a,b]));
 await assert.rejects(publicWorkerOwners(env,controller.signal,async()=>{controller.abort();return {users:[]};}));
 await assert.rejects(publicWorkerOwners(env,new AbortController().signal,async()=>({users:[],nextPage:2})),/bounded/);
});
test('public worker can admit newly registered accounts without hand-editing owner IDs, while private mode stays closed',async()=>{
 const env={ORBIT_WORKER_ENABLED:'1',ORBIT_PUBLIC_SIGNUP_ENABLED:'1',ORBIT_APP_ORIGIN:'https://orbit.invalid',CREDENTIAL_KEY:Buffer.alloc(32,1).toString('base64')};const config=workerConfiguration(env);assert.deepEqual(config.owners,[]);assert.throws(()=>workerConfiguration({...env,ORBIT_PUBLIC_SIGNUP_ENABLED:'0'}));
 const seen:string[]=[];const deps:WorkerDependencies={discoverOwners:async()=>[a,b],revision:async owner=>{seen.push(owner);return null;},read:async()=>null,write:async()=>{throw Error('No writes for unopened accounts');},synchronize:async()=>{throw Error('Do not create accounts from worker');}};
 const result=await runWorker(config,deps,new AbortController().signal,true);assert.equal(result?.waiting,2);assert.deepEqual(seen,[a,b]);
});
