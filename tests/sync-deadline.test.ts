import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as pause} from 'node:timers/promises';
import {withSyncDeadline,usingSyncLease,SyncPassTimeout,type SyncGuard} from '../lib/server/sync-runner.ts';
import {workerTick} from '../lib/server/worker-loop.ts';
import {createProviderRequest} from '../lib/server/provider-http.ts';
import {workerStorage,workerState} from './fixtures/worker-storage.ts';
import {moduleAt} from './fixtures/module-at.ts';
import {alice} from './fixtures/learning-storage.ts';

const signal=()=>new AbortController().signal;
function waitForAbort(signal?:AbortSignal):Promise<never> {
  assert(signal);signal.throwIfAborted();return new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
}

test('a whole-pass deadline ends even non-cooperative work, while lease ownership can record the failure',async()=>{
  let released=0,workGuard:SyncGuard|undefined,failureSaved=false;
  const leases={acquire:async()=> 'token',renew:async()=>true,release:async()=>{released++;}};
  await assert.rejects(usingSyncLease(leases,alice,async lease=>{
    try{return await withSyncDeadline(lease,async guard=>{workGuard=guard;return new Promise(()=>{});},10);}
    catch(error){lease.check();failureSaved=error instanceof SyncPassTimeout;throw error;}
  }),SyncPassTimeout);
  assert(failureSaved);assert.equal(released,1);assert(workGuard?.signal.aborted);assert.throws(()=>workGuard!.check(),SyncPassTimeout);
});

test('caller cancellation ends a pass without waiting for its deadline and completed passes close their guard',async()=>{
  const stop=new AbortController(),lease:SyncGuard={token:'token',signal:stop.signal,check(){stop.signal.throwIfAborted();}};
  const running=withSyncDeadline(lease,async guard=>waitForAbort(guard.signal),1000);
  stop.abort(new Error('Stopped by caller'));await assert.rejects(running,/Stopped by caller/);
  let completed:SyncGuard|undefined;
  assert.equal(await withSyncDeadline({token:'token',signal:signal(),check(){}},async guard=>{completed=guard;return 42;},1000),42);
  assert(completed?.signal.aborted);
});

test('timed-out provider work retains earlier checkpoints, saves retry status, releases the lease and resumes',async()=>{
  const f=await workerStorage();try{
    let reached=false;
    f.stateControl.onProvider=async(provider,signal)=>{if(provider==='codeforces'){reached=true;await waitForAbort(signal);}};
    const deps={...f.deps,synchronize:(owner:string,options:Parameters<typeof f.sync.synchronize>[1])=>f.sync.synchronize(owner,{...options,timeoutMs:500})};
    assert.equal((await workerTick({owners:[alice],intervalMs:15000},deps,signal())).failed,1);assert(reached);
    const saved=(await f.repository.load(alice))!,receipt=await f.values.read(alice,'worker-status');
    assert(saved.connections.find(c=>c.id==='leetcode')?.lastSync);assert.equal(saved.connections.find(c=>c.id==='codeforces')?.lastSync,undefined);
    assert.equal(saved.problems[0].notes,'My notes');assert.equal(saved.problems[0].editorialEdits?.submission.text,'My personal edition');
    assert.equal(receipt?.status,'retrying');assert.equal(receipt?.code,'timeout');assert.equal(receipt?.stage,'refresh codeforces');assert.equal(f.requests.length,0);
    const available=await f.leases.acquire(alice);assert(available);await f.leases.release(alice,available);
    f.stateControl.onProvider=undefined;
    assert.equal((await workerTick({owners:[alice],intervalMs:15000},{...f.deps,now:()=>Date.now()+60000},signal())).completed,1);
    assert.deepEqual(f.requests,['coaching']);assert.equal((await f.repository.load(alice))!.messages.filter(m=>m.role==='assistant').length,1);
  }finally{await f.close();}
});

test('timeout during inference preserves its durable claim and allowance for a bounded later retry',async()=>{
  const f=await workerStorage(workerState(false));try{
    let reached=false;f.stateControl.onRequest=async(_kind,signal)=>{reached=true;await waitForAbort(signal);};
    const deps={...f.deps,synchronize:(owner:string,options:Parameters<typeof f.sync.synchronize>[1])=>f.sync.synchronize(owner,{...options,timeoutMs:500})};
    assert.equal((await workerTick({owners:[alice],intervalMs:15000},deps,signal())).failed,1);assert(reached);
    const saved=(await f.repository.load(alice))!;assert.equal(saved.jobs[0].status,'running');assert.equal(saved.aiUsage.operations?.coaching,1);assert(saved.activeCoachRequest);
    assert.equal(saved.messages.filter(m=>m.role==='assistant').length,0);
    const expired=structuredClone(saved);expired.jobs[0].nextAt=new Date(0).toISOString();expired.activeCoachRequest!.expiresAt=new Date(0).toISOString();
    assert(await f.repository.commit(alice,expired,saved.revision));f.stateControl.onRequest=undefined;
    assert.equal((await workerTick({owners:[alice],intervalMs:15000},{...f.deps,now:()=>Date.now()+60000},signal())).completed,1);
    const complete=(await f.repository.load(alice))!;assert.equal(complete.jobs[0].status,'done');assert.equal(complete.aiUsage.operations?.coaching,2);assert.equal(complete.messages.filter(m=>m.role==='assistant').length,1);
  }finally{await f.close();}
});

test('an uncooperative late provider cannot save over replacement ownership after timeout',async()=>{
  const f=await workerStorage(workerState(false));let finish:()=>void=()=>{},completions=0;try{
    let reached=false;f.stateControl.onProvider=async provider=>{if(provider==='codeforces'){reached=true;await new Promise<void>(resolve=>{finish=resolve;});}};
    await assert.rejects(f.sync.synchronize(alice,{timeoutMs:500,onComplete:async()=>{completions++;}}),SyncPassTimeout);assert(reached);
    const replacement=await f.leases.acquire(alice);assert(replacement);finish();await pause(20);
    assert.equal((await f.repository.load(alice))!.connections.find(c=>c.id==='codeforces')?.lastSync,undefined);assert.equal(completions,0);
    await f.values.write(alice,'last-sync',{replacement:true},replacement);assert.equal((await f.values.read(alice,'last-sync'))?.replacement,true);
    await f.leases.release(alice,replacement);
  }finally{finish();await f.close();}
});

test('cancelled Codeforces waiters do not fetch or consume future rate-limit slots; other providers are independent',async()=>{
  const calls:string[]=[],starts:number[]=[];
  const request=createProviderRequest({spacingMs:30,timeoutMs:2000,request:async(input)=>{calls.push(String(input));starts.push(Date.now());return Response.json({ok:true});}});
  await request('https://codeforces.com/api/user.info');
  const stop=new AbortController();const waiting=request('https://codeforces.com/api/user.rating',{signal:stop.signal});stop.abort(new Error('cancel this waiter'));await assert.rejects(waiting,/cancel this waiter/);
  for(let i=0;i<10;i++){const aborted=new AbortController();aborted.abort();await assert.rejects(request('https://codeforces.com/api/user.status?from='+i,{signal:aborted.signal}));}
  await request('https://api.github.com/users/example');
  await request('https://codeforces.com/api/user.status');
  assert.deepEqual(calls,['https://codeforces.com/api/user.info','https://api.github.com/users/example','https://codeforces.com/api/user.status']);
  assert(starts[2]-starts[0]>=25);
});

test('push delivery honours cancellation before starting another subscription',async()=>{
  let calls=0;const stop=new AbortController();
  const {sendNotifications}=moduleAt<typeof import('../lib/server/notifications.ts')>('lib/server/notifications.ts',{
    'web-push':{default:{generateRequestDetails:(subscription:{endpoint:string})=>({endpoint:subscription.endpoint,method:'POST',headers:{},body:'fixture'})}},
    './store':{environment:()=>({VAPID_PUBLIC_KEY:'fixture',VAPID_PRIVATE_KEY:'fixture',ORBIT_APP_ORIGIN:'https://orbit.invalid'})},
  },{AbortSignal,fetch:async(_url:string,options:RequestInit)=>{assert(options.signal);calls++;stop.abort(new Error('end pass'));return new Response(null,{status:201});}});
  const state=workerState(false);state.notifications=[{endpoint:'https://push.invalid/1'},{endpoint:'https://push.invalid/2'}];
  await assert.rejects(sendNotifications(state,{title:'Fixture',body:'Fixture'},stop.signal),/end pass/);assert.equal(calls,1);
});
