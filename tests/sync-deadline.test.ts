import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as pause} from 'node:timers/promises';
import {withSyncDeadline,usingSyncLease,SyncPassTimeout,type SyncGuard} from '../lib/server/sync-runner.ts';
import {workerTick} from '../lib/server/worker-loop.ts';
import {createProviderRequest} from '../lib/server/provider-http.ts';
import {workerStorage,workerState} from './fixtures/worker-storage.ts';
import {moduleAt} from './fixtures/module-at.ts';
import {alice,bob} from './fixtures/learning-storage.ts';
import {scheduledProcessing} from '../lib/server/scheduled-processing.ts';
import {observeScheduledTransfer} from '../lib/server/scheduled-transfer.ts';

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

test('an interrupted full scheduled pass retains its committed provider receipts without postponing a retry',async()=>{
  const startedAt='2026-11-02T02:05:00.000Z',secret='test_'.repeat(12);
  const env={CRON_SECRET:secret,ORBIT_SCHEDULED_PROCESSING_ENABLED:'1',ORBIT_AUTH_PROVIDER:'self-hosted',
    ORBIT_PUBLIC_SIGNUP_ENABLED:'0',ORBIT_ALLOWED_USER_IDS:alice,ORBIT_APP_ORIGIN:'https://orbit-coding.vercel.app',
    ORBIT_MANAGED_DATABASE_HOST:'ep-fixture.neon.tech',CREDENTIAL_KEY:Buffer.alloc(32,1).toString('base64')};
  const stop=new AbortController();
  const request=(signal?:AbortSignal)=>new Request('https://orbit-coding.vercel.app/api/internal/process',{headers:{Authorization:'Bearer '+secret},signal});
  const state=workerState(false);state.jobs=[];state.settings.calendars=['https://calendar.invalid/private'];
  const f=await workerStorage(state);try{
    const transfer={bytes:10,queries:1,transactions:1};
    const previousDay={date:'2026-11-01',mode:'blocked',status:'paused',transfer:{bytes:5,queries:1,transactions:1}};
    await f.values.write(alice,'worker-status',{nextRun:startedAt,failures:0,scheduledTransferDays:[previousDay]});
    const deps={...f.deps,now:()=>Date.parse(startedAt),revision:async(owner:string)=>{
      observeScheduledTransfer(owner,transfer);return f.deps.revision(owner);
    }};
    f.stateControl.onProvider=async(provider,_signal,state)=>{
      state.connections.find(c=>c.id===provider)!.submissionCheck={handle:'private-fixture',checkedAt:startedAt,
        outcome:provider==='leetcode'?'complete':'partial',returned:provider==='leetcode'?2:3,latestSavedSubmissionAt:'2026-10-01T00:00:00Z'};
    };
    f.stateControl.onCalendar=async signal=>{stop.abort();await waitForAbort(signal);};
    const interrupted=await scheduledProcessing(request(stop.signal),env,deps);
    assert.equal(interrupted.status,503);
    assert.deepEqual(await interrupted.json(),{completed:0,failed:0,waiting:0,interrupted:true});
    const receipt=await f.values.read(alice,'worker-status');
    assert.deepEqual(receipt?.scheduledRun,{mode:'full',startedAt,transfer,providers:{
      leetcode:{outcome:'complete',checkedAt:startedAt,returned:2},codeforces:{outcome:'partial',checkedAt:startedAt,returned:3},
    }});
    assert.equal(receipt?.nextRun,startedAt);assert.equal(receipt?.failures,0);assert.equal(receipt?.lastSuccessAt,undefined);
    assert.deepEqual(receipt?.scheduledTransferMonth,{period:'2026-11-01',runs:0,bytes:0,queries:0,transactions:0});
    assert.deepEqual(receipt?.scheduledTransferDays,[previousDay]);
    assert.equal(await f.values.read(bob,'worker-status'),null);

    const base=(await f.repository.load(alice))!,manual=structuredClone(base);
    const provider=manual.connections.find(c=>c.id==='leetcode')!;
    assert.equal(provider.submissionCheck?.returned,2);
    provider.submissionCheck={...provider.submissionCheck!,checkedAt:'2026-11-02T02:05:01.000Z',returned:7};
    await f.sync.persistObservation(alice,base,manual,'Manual Profile refresh',undefined,current=>f.sync.validateProviderObservation(base,current,'leetcode'));
    assert.deepEqual(await f.values.read(alice,'worker-status'),receipt);

    f.stateControl.onCalendar=async()=>{};
    const completed=await scheduledProcessing(request(),env,deps);
    assert.equal(completed.status,200);assert.deepEqual(await completed.json(),{completed:1,failed:0,waiting:0});
    const final=await f.values.read(alice,'worker-status');
    assert.deepEqual(f.providers,['leetcode','codeforces']);
    assert.deepEqual((final?.scheduledRun as {providers:unknown})?.providers,{});
    assert.deepEqual(final?.scheduledTransferMonth,{period:'2026-11-01',runs:1,...transfer});
    assert.deepEqual(final?.scheduledTransferDays,[{date:'2026-11-02',mode:'full',status:'completed',transfer},previousDay]);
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
