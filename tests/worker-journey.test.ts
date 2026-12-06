import {test} from 'node:test';
import assert from 'node:assert/strict';
import {workerTick} from '../lib/server/worker-loop.ts';
import {ownedTransaction} from '../lib/server/postgres-repository.ts';
import {SyncLeaseLost} from '../lib/server/sync-fence.ts';
import {workerStorage,workerState,source} from './fixtures/worker-storage.ts';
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
  assert.equal((await f.sync.synchronize(alice)).running,false);assert(f.requests.length>0);
 }finally{await f.close();}
});

test('the worker processes saved coaching then a full editable editorial without a web request or agent',async()=>{
 const f=await workerStorage();try {
  assert.equal((await workerTick(config,f.deps,signal())).completed,1);
  let s=(await f.repository.load(alice))!;assert.equal(s.jobs.find(j=>j.kind==='coaching')?.status,'done');assert.equal(s.messages.at(-1)?.text,'Try the empty input first.');assert.equal(s.aiUsage.operations?.coaching,1);assert.equal(s.activeCoachRequest,undefined);
  f.stateControl.onRequest=async kind=>{if(kind==='analysis'){const current=await f.store.load(alice);current.problems[0].editorialEdits!.submission.text='Edited during generation';await f.store.save(alice,current,current.revision,'User edition');}};
  const next={...f.deps,now:()=>Date.now()+16000};
  assert.equal((await workerTick(config,next,signal())).completed,1);
  s=(await f.repository.load(alice))!;assert.equal(s.jobs.find(j=>j.kind==='analysis')?.status,'done');assert.equal(s.attempts[0].review?.editorial.length,3);
  assert.equal(s.attempts[0].review?.editorial[2].cpp,source);assert(s.attempts[0].review?.editorial.every(e=>e.intuition&&e.walkthrough&&e.cpp));
  assert.equal(s.problems[0].editorialEdits!.submission.text,'Edited during generation');assert.equal(s.problems[0].notes,'My notes');assert.equal(s.aiUsage.operations?.analysis,1);
  assert.deepEqual(f.requests,['coaching','analysis']);assert.deepEqual(f.providers,['leetcode','codeforces']);
  assert.equal((await f.values.read(alice,'last-sync'))?.source,'worker');
 }finally{await f.close();}
});

test('an interrupted request keeps its durable claim and allowance, then resumes after the claim expires',async()=>{
 const f=await workerStorage(workerState(false));try {
  const stop=new AbortController();f.stateControl.onRequest=async()=>{stop.abort(new Error('Simulated process stop'));throw new Error('Interrupted response');};
  await workerTick(config,f.deps,stop.signal);
  let s=(await f.repository.load(alice))!;assert.equal(s.jobs[0].status,'running');assert.equal(s.jobs[0].attempts,1);assert.equal(s.aiUsage.operations?.coaching,1);assert.equal(s.messages.length,1);
  const retry=structuredClone(s);retry.activeCoachRequest!.expiresAt=new Date(0).toISOString();retry.jobs[0].nextAt=new Date(0).toISOString();
  assert(await f.repository.commit(alice,retry,s.revision));f.stateControl.onRequest=undefined;
  assert.equal((await workerTick(config,f.deps,signal())).completed,1);
  s=(await f.repository.load(alice))!;assert.equal(s.jobs[0].status,'done');assert.equal(s.jobs[0].attempts,2);assert.equal(s.aiUsage.operations?.coaching,2);assert.equal(s.messages.filter(m=>m.role==='assistant').length,1);
 }finally{await f.close();}
});

test('a worker that loses its lease during inference cannot publish a late answer',async()=>{
 const f=await workerStorage(workerState(false));try {
  f.stateControl.onRequest=async()=>{
   await ownedTransaction(f.sql!,alice,async tx=>{await tx.query("UPDATE orbit_runtime.sync_leases SET expires_at=clock_timestamp()-interval '1 second' WHERE owner=$1",[alice]);});
   assert(await f.leases.acquire(alice));
  };
  await assert.rejects(f.sync.synchronize(alice),SyncLeaseLost);
  const s=(await f.repository.load(alice))!;assert.equal(s.messages.length,1);assert.equal(s.jobs[0].status,'running');assert.equal(s.aiUsage.operations?.coaching,1);
 }finally{await f.close();}
});

test('quota deferral and partial provider results survive a fresh worker pass',async()=>{
 const f=await workerStorage(workerState(false));try {
  f.quota();await workerTick(config,f.deps,signal());
  let s=(await f.repository.load(alice))!;assert.equal(s.jobs[0].status,'pending');assert.equal(s.jobs[0].attempts,0);assert.equal(s.aiUsage.operations?.coaching,1);
  await workerTick(config,{...f.deps,now:()=>Date.now()+16000},signal());assert.equal(f.requests.length,1);
  s=(await f.repository.load(alice))!;assert.equal(s.messages.length,1);assert(s.connections.filter(c=>['leetcode','codeforces'].includes(c.id)).every(c=>c.lastSync));assert.equal(s.connections.find(c=>c.id==='github')?.lastSync,undefined);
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

test('a newly queued editorial reserves normally when database JSON objects reorder their keys',async()=>{
 const state=workerState();state.jobs=[];state.messages=[];const f=await workerStorage(state);
 try{
  const load=f.repository.load.bind(f.repository);const reorder=(value:unknown):unknown=>Array.isArray(value)?value.map(reorder):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([key,v])=>[key,reorder(v)])):value;
  f.repository.load=async owner=>{const state=await load(owner);if(state)state.jobs=JSON.parse(JSON.stringify(reorder(state.jobs)));return state;};
  assert.equal((await workerTick(config,f.deps,signal())).completed,1);
  const saved=(await load(alice))!;assert.equal(saved.jobs.find(j=>j.kind==='analysis')?.status,'done');assert.equal(saved.aiUsage.operations?.analysis,1);assert.deepEqual(f.requests,['analysis']);
 }finally{await f.close();}
});

test('editorial provider receipt is durable before inference and survives a worker restart with returned token usage',async()=>{
 const state=workerState();state.jobs=[];state.messages=[];const f=await workerStorage(state);try{
  f.stateControl.onRequest=async()=>{const saved=(await f.repository.load(alice))!;assert.equal(saved.attempts[0].editorialGenerations?.at(-1)?.outcome,'requesting');assert.equal(saved.attempts[0].editorialGenerations?.at(-1)?.model,'fixture-model');};
  assert.equal((await workerTick(config,f.deps,signal())).completed,1);
  const s=(await f.repository.load(alice))!,review=s.attempts[0].review!,receipt=review.generation!;
  assert.equal(receipt.source,'gemini');assert.equal(receipt.outcome,'published');assert.equal(receipt.modelVersion,'fixture-returned-model');assert.equal(receipt.usage?.totalTokens,100);assert.equal(s.attempts[0].editorialGenerations?.at(-1)?.responseId,'fixture-response');assert.equal(s.problems[0].editorialEdits?.submission.text,'My personal edition');
 }finally{await f.close();}
});

test('queued typed coaching cannot inherit voice mode from an earlier call',async()=>{
 const state=workerState(false);state.jobs[0].payload.inputSource='typed';state.jobs[0].payload.interactionMode='voice';const f=await workerStorage(state);try{
  assert.equal((await workerTick(config,f.deps,signal())).completed,1);
  const saved=(await f.repository.load(alice))!;assert.equal(saved.messages.at(-1)?.inputSource,'typed');assert.equal(saved.messages.at(-1)?.interactionMode,'text');assert.equal(saved.messages[0].inputSource,'typed');
 }finally{await f.close();}
});


test('a bounded scheduled batch saves multiple jobs, yielding after the first job when time is short',async()=>{
 for(const [timeoutMs,expected] of [[150_000,['coaching','analysis']],[59_000,['coaching']]] as const){
  const f=await workerStorage();
  try{
   const result=await f.sync.synchronize(alice,{analysisBatch:3,timeoutMs});
   assert.equal(result.running,false);
   assert.deepEqual(f.requests,expected);
   const state=(await f.repository.load(alice))!;
   assert.equal(state.jobs.find(job=>job.kind==='coaching')?.status,'done');
   assert.equal(state.jobs.find(job=>job.kind==='analysis')?.status,expected.length===2?'done':'pending');
  }finally{await f.close();}
 }
});
