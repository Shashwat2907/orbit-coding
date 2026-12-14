import {test} from 'node:test';
import assert from 'node:assert/strict';
import {workerTick} from '../lib/server/worker-loop.ts';
import {ownedTransaction} from '../lib/server/postgres-repository.ts';
import {SyncLeaseLost} from '../lib/server/sync-fence.ts';
import {workerStorage,workerState} from './fixtures/worker-storage.ts';
import {alice} from './fixtures/learning-storage.ts';
import {databaseUsage} from '../lib/domain/database-usage.ts';
const config={owners:[alice],intervalMs:15000};
const signal=()=>new AbortController().signal;

test('usage safety waits preserve jobs and progress without spending provider allowance or increasing failure counts',async()=>{
 const f=await workerStorage();try{
  const before=(await f.repository.load(alice))!;
  f.stateControl.usage=databaseUsage({enabled:true,budgetBytes:1_000_000},{bytes:900000,queries:10,transactions:2});
  const result=await workerTick(config,f.deps,signal());assert.equal(result.failed,0);assert.equal(result.waiting,1);
  assert.equal(f.requests.length,0);assert.equal(f.providers.length,0);assert.deepEqual(await f.repository.load(alice),before);
  assert.equal(f.stateControl.retentionRuns,1,'Bounded replay privacy cleanup must continue while optional work waits.');
  const receipt=await f.values.read(alice,'worker-status');assert.equal(receipt?.status,'paused');assert.equal(receipt?.failures,0);assert.equal(receipt?.lastSuccessAt,undefined);
  assert.equal((await workerTick(config,f.deps,signal())).waiting,1);
  f.stateControl.usage=databaseUsage({enabled:true,budgetBytes:1_000_000},{bytes:0,queries:0,transactions:0});
  assert.equal((await f.sync.synchronize(alice)).running,false);assert.deepEqual(f.providers,['leetcode','codeforces']);assert.deepEqual(f.requests,[]);
 }finally{await f.close();}
});

test('the worker refreshes platforms without running old AI jobs or removing learner work',async()=>{
 const state=workerState();
 state.jobs.push({id:'analysis',kind:'analysis',payload:{attemptId:state.attempts[0].id},status:'pending',attempts:0,nextAt:new Date(0).toISOString()});
 const f=await workerStorage(state);try{
  assert.equal((await workerTick(config,f.deps,signal())).completed,1);
  assert.equal((await workerTick(config,{...f.deps,now:()=>Date.now()+16000},signal())).completed,1);
  const saved=(await f.repository.load(alice))!;
  assert.deepEqual(saved.jobs,state.jobs);
  assert.deepEqual(saved.messages,state.messages);
  assert.equal(saved.aiUsage.count,0);
  assert.equal(saved.aiUsage.operations?.coaching,0);
  assert.equal(saved.aiUsage.operations?.analysis,0);
  assert.equal(saved.activeCoachRequest,undefined);
  assert.equal(saved.attempts[0].review,undefined);
  assert.equal(saved.problems[0].editorialEdits?.submission.text,'My personal edition');
  assert.equal(saved.problems[0].notes,'My notes');
  assert.deepEqual(f.requests,[]);
  assert.deepEqual(f.providers,['leetcode','codeforces']);
  const receipt=await f.values.read(alice,'worker-status');
  assert.equal((await f.values.read(alice,'last-sync'))?.source,'worker');
  assert.equal(receipt?.pending,0);
 }finally{await f.close();}
});

test('an expired foreground claim stays dormant across worker passes',async()=>{
 const state=workerState(false),expiresAt=new Date(0).toISOString();
 state.jobs[0].status='running';
 state.jobs[0].attempts=1;
 state.activeCoachRequest={id:state.jobs[0].id,expiresAt,conversationId:'general'};
 const f=await workerStorage(state);try{
  assert.equal((await workerTick(config,f.deps,signal())).completed,1);
  assert.equal((await workerTick(config,{...f.deps,now:()=>Date.now()+16000},signal())).completed,1);
  const saved=(await f.repository.load(alice))!;
  assert.deepEqual(saved.activeCoachRequest,state.activeCoachRequest);
  assert.deepEqual(saved.jobs,state.jobs);
  assert.equal(saved.aiUsage.count,0);
  assert.equal(saved.aiUsage.operations?.coaching,0);
  assert.equal(saved.aiUsage.operations?.analysis,0);
  assert.deepEqual(saved.messages,state.messages);
  assert.deepEqual(f.requests,[]);
 }finally{await f.close();}
});

test('a worker that loses its lease during a refresh cannot publish late platform results',async()=>{
 const f=await workerStorage(workerState(false));try{
  let replacement:string|null=null;
  f.stateControl.onProvider=async provider=>{
   if(provider!=='codeforces')return;
   await ownedTransaction(f.sql!,alice,tx=>tx.query("UPDATE orbit_runtime.sync_leases SET expires_at=clock_timestamp()-interval '1 second' WHERE owner=$1",[alice]));
   replacement=await f.leases.acquire(alice);
   assert(replacement);
  };
  await assert.rejects(f.sync.synchronize(alice),SyncLeaseLost);
  const saved=(await f.repository.load(alice))!;
  assert(saved.connections.find(c=>c.id==='leetcode')?.lastSync);
  assert.equal(saved.connections.find(c=>c.id==='codeforces')?.lastSync,undefined);
  assert.deepEqual(f.requests,[]);
  if(replacement)await f.leases.release(alice,replacement);
 }finally{await f.close();}
});

test('failure in a later stage retains earlier synchronized observations and schedules a retry',async()=>{
 const f=await workerStorage(workerState(false));try {
  f.failTiming();assert.equal((await workerTick(config,f.deps,signal())).failed,1);
  const s=(await f.repository.load(alice))!;assert(s.connections.filter(c=>['leetcode','codeforces'].includes(c.id)).every(c=>c.lastSync));assert.equal(s.connections.find(c=>c.id==='github')?.lastSync,undefined);assert.equal(f.requests.length,0);
  assert.equal((await f.values.read(alice,'worker-status'))?.status,'retrying');
 }finally{await f.close();}
});


test('a provider refresh cannot merge observations after the connected account changes',async()=>{
 const f=await workerStorage(workerState(false));try {
  f.stateControl.onProvider=async provider=>{if(provider==='leetcode'){const s=await f.store.load(alice);s.identity!.handles.leetcode='ReplacementAccount';await f.store.save(alice,s,s.revision,'Change source');}};
  assert.equal((await workerTick(config,f.deps,signal())).failed,1);
  const saved=(await f.repository.load(alice))!;assert.equal(saved.identity?.handles.leetcode,'ReplacementAccount');assert.equal(saved.connections.find(c=>c.id==='leetcode')?.lastSync,undefined);
  assert.equal(f.requests.length,0);
 }finally{await f.close();}
});
