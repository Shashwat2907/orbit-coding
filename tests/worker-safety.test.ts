import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as pause} from 'node:timers/promises';
import {workerConfiguration,workerOnceTimeout} from '../lib/server/worker-config.ts';
import {workerTick,runWorker,type WorkerDependencies} from '../lib/server/worker-loop.ts';
import {usingSyncLease,type SyncGuard} from '../lib/server/sync-runner.ts';
import {SyncLeaseLost,stageSyncFence} from '../lib/server/sync-fence.ts';
import {PostgresSyncLeases} from '../lib/server/postgres-sync-leases.ts';
import {PostgresRuntimeValues} from '../lib/server/postgres-runtime-values.ts';
import {ownedTransaction} from '../lib/server/postgres-repository.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {learningStorage,alice,bob} from './fixtures/learning-storage.ts';

const environment=()=>({ORBIT_WORKER_ENABLED:'1',ORBIT_APP_ORIGIN:'http://127.0.0.1:5174',ORBIT_WORKER_USER_IDS:alice,ORBIT_ALLOWED_USER_IDS:alice,CREDENTIAL_KEY:Buffer.alloc(32,1).toString('base64')});
test('worker enablement and account scope are explicit, bounded and independent of request metadata',()=>{
  assert.deepEqual(workerConfiguration(environment()),{owners:[alice],intervalMs:60000});
  for(const extra of [{ORBIT_WORKER_ENABLED:''},{ORBIT_WORKER_USER_IDS:''},{ORBIT_WORKER_USER_IDS:bob},{ORBIT_WORKER_USER_IDS:'user-metadata'},{ORBIT_WORKER_INTERVAL_SECONDS:'0'},{CREDENTIAL_KEY:'short'}])assert.throws(()=>workerConfiguration({...environment(),...extra}));
});

test('managed database workers permit sleep between bounded background passes',()=>{
 const managed={...environment(),ORBIT_MANAGED_DATABASE_HOST:'ep-personal.neon.tech'};
 assert.throws(()=>workerConfiguration(managed),/1200 seconds/);
 assert.equal(workerConfiguration({...managed,ORBIT_WORKER_INTERVAL_SECONDS:'1200'}).intervalMs,1200000);
 for(const value of ['1199','3601'])assert.throws(()=>workerConfiguration({...managed,ORBIT_WORKER_INTERVAL_SECONDS:value}));
});

test('scheduled execution has a bounded deadline and exposes failed ticks to its caller',async()=>{
  assert.equal(workerOnceTimeout({}),120000);
  assert.equal(workerOnceTimeout({ORBIT_WORKER_ONCE_TIMEOUT_SECONDS:'180'}),180000);
  for(const value of ['0','181','no','1.5'])assert.throws(()=>workerOnceTimeout({ORBIT_WORKER_ONCE_TIMEOUT_SECONDS:value}));
  const f=loopFixture();f.setFail();
  assert.deepEqual(await runWorker({owners:[alice],intervalMs:60000},f.deps,new AbortController().signal,true),{completed:0,failed:1,waiting:0});
});

test('renewal cannot revive an expired lease and stale workers cannot commit progress or receipts',async()=>{
  for(const backend of ['postgres','d1'] as const) {
    const f=await learningStorage(backend,initialWorkspace(),initialWorkspace());try {
      const first=crypto.randomUUID(),second=crypto.randomUUID(),now=new Date().toISOString(),future=new Date(Date.now()+600000).toISOString();
      if(backend==='postgres') {
        const leases=new PostgresSyncLeases(f.sql!),token=await leases.acquire(alice);assert(token);
        assert.equal(await leases.renew(alice,token),true);assert.equal(await leases.acquire(alice),null);
        await ownedTransaction(f.sql!,alice,async tx=>{await tx.query("UPDATE orbit_runtime.sync_leases SET expires_at=clock_timestamp()-interval '1 second' WHERE owner=$1",[alice]);});
        assert.equal(await leases.renew(alice,token),false);
        const replacement=await leases.acquire(alice);assert(replacement);assert.notEqual(replacement,token);
        const stale=(await f.repository.load(alice))!;stale.settings.aiConsent=true;stageSyncFence(stale,token);
        await assert.rejects(f.repository.commit(alice,stale,stale.revision),SyncLeaseLost);
        await assert.rejects(new PostgresRuntimeValues(f.sql!).write(alice,'worker-status',{nextRun:now},token),SyncLeaseLost);
        await leases.release(alice,token);assert.equal(await leases.acquire(alice),null);
        stageSyncFence(stale,replacement);assert.equal(await f.repository.commit(alice,stale,stale.revision),true);
        assert.equal((await f.repository.load(bob))!.settings.aiConsent,false);
      }else {
        await f.d1!.prepare('INSERT INTO sync_leases(owner,token,expires_at) VALUES(?,?,?)').bind(alice,second,future).run();
        const stale=(await f.repository.load(alice))!;stale.settings.aiConsent=true;stageSyncFence(stale,first);
        assert.equal(await f.repository.commit(alice,stale,stale.revision),false);
        assert.equal((await f.repository.load(alice))!.settings.aiConsent,false);
        stageSyncFence(stale,second);assert.equal(await f.repository.commit(alice,stale,stale.revision),true);
      }
    }finally{await f.close();}
  }
});

test('heartbeat failure aborts pending work and releases only the acquired token',async()=>{
  let renewals=0,released=0;
  await assert.rejects(usingSyncLease({acquire:async()=> 'token',renew:async()=>{renewals++;return false;},release:async(_owner,token)=>{assert.equal(token,'token');released++;}},alice,async guard=>{
    await new Promise<void>(resolve=>guard.signal.addEventListener('abort',()=>resolve(),{once:true}));guard.check();
  },{heartbeatMs:2}),SyncLeaseLost);
  assert.equal(renewals,1);assert.equal(released,1);
  const abort=new AbortController();abort.abort();let acquired=false;
  await assert.rejects(usingSyncLease({acquire:async()=>{acquired=true;return 'token';},renew:async()=>true,release:async()=>{}},alice,async()=>{}, {signal:abort.signal}));assert.equal(acquired,false);
});

function loopFixture() {
  let time=Date.now(),calls=0,fail=false;
  const values=new Map<string,Record<string,unknown>>(),logs:Record<string,string|number>[]=[];
  const guard:SyncGuard={token:crypto.randomUUID(),signal:new AbortController().signal,check(){}};
  const result={running:false as const,changed:true,pending:1,connections:[]};
  const deps:WorkerDependencies={revision:async(owner)=>owner===bob?null:1,read:async(owner)=>values.get(owner)||null,write:async(owner,key,data)=>{if(key==='worker-status')values.set(owner,data);},now:()=>time,log:event=>logs.push(event),
    synchronize:async(_owner,options)=>{if(options.beforeStart&&!await options.beforeStart(guard))return {running:true};calls++;if(fail){await options.onFailure!(guard);throw new Error('Private provider content must not be logged');}await options.onComplete!(result,guard);return result;}};
  return {deps,values,logs,get calls(){return calls;},advance(ms:number){time+=ms;},setFail(){fail=true;}};
}
test('worker scheduling survives a loop restart, backs off failures and skips missing accounts',async()=>{
  const f=loopFixture(),config={owners:[alice,bob],intervalMs:60000},signal=new AbortController().signal;
  assert.deepEqual(await workerTick(config,f.deps,signal),{completed:1,failed:0,waiting:1});
  const lastSuccessAt=f.values.get(alice)?.lastSuccessAt;assert.equal(lastSuccessAt,f.values.get(alice)?.lastRun);assert.equal(f.values.get(alice)?.intervalSeconds,60);
  assert.deepEqual(await workerTick(config,f.deps,signal),{completed:0,failed:0,waiting:2});assert.equal(f.calls,1);
  f.advance(60001);f.setFail();await workerTick(config,f.deps,signal);assert.equal(f.values.get(alice)?.failures,1);
  assert.equal(f.values.get(alice)?.lastSuccessAt,lastSuccessAt);assert.notEqual(f.values.get(alice)?.lastRun,lastSuccessAt);
  await workerTick(config,f.deps,signal);assert.equal(f.calls,2);
  assert(!JSON.stringify(f.logs).includes('Private provider'));assert(!JSON.stringify(f.values).includes('Private provider'));
});
test('failure receipts never schedule a retry before a managed worker can wake',async()=>{
 const f=loopFixture();f.setFail();const before=f.deps.now!();
 await workerTick({owners:[alice],intervalMs:1200000},f.deps,new AbortController().signal);
 assert.equal(Date.parse(String(f.values.get(alice)?.nextRun))-before,1200000);
 assert.equal(f.values.get(alice)?.intervalSeconds,1200);
});

test('shutdown interrupts idle polling without starting another account cycle',async()=>{
  const f=loopFixture(),stop=new AbortController();
  const running=runWorker({owners:[alice],intervalMs:60000},f.deps,stop.signal);
  await pause(5);stop.abort();await running;assert.equal(f.calls,1);
});

test('waiting diagnostics distinguish missing accounts, not-due schedules and competing sync without claiming completion',async()=>{
 const f=loopFixture(),signal=new AbortController().signal,config={owners:[alice,bob],intervalMs:60000};
 await workerTick(config,f.deps,signal);assert.equal(f.logs.at(-1)?.missingWorkspace,1);
 await workerTick(config,f.deps,signal);assert.equal(f.logs.at(-1)?.notDue,1);assert.equal(f.logs.at(-1)?.busyOrRescheduled,0);
 f.advance(180000);f.deps.synchronize=async()=>({running:true});
 assert.deepEqual(await workerTick(config,f.deps,signal),{completed:0,failed:0,waiting:2});assert.equal(f.logs.at(-1)?.busyOrRescheduled,1);assert.equal(f.logs.at(-1)?.maxLatenessSeconds,120);assert.equal(f.logs.at(-1)?.missingWorkspace,1);assert(!JSON.stringify(f.logs).includes(alice));
});

test('worker failures expose bounded stage and code without logging private error text',async()=>{
 const f=loopFixture();f.deps.synchronize=async(_owner,options)=>{const guard:SyncGuard={token:crypto.randomUUID(),signal:new AbortController().signal,check(){}};await options.onFailure!(guard,{stage:'attempt timing',code:'40001'});throw Object.assign(new Error('Private source and password'),{code:'40001'});};
 await workerTick({owners:[alice],intervalMs:60000},f.deps,new AbortController().signal);
 assert.equal(f.values.get(alice)?.stage,'attempt timing');assert.equal(f.values.get(alice)?.code,'40001');assert(f.logs.some(e=>e.event==='worker.failure'&&e.stage==='attempt timing'));
 assert(!JSON.stringify(f.logs).includes('Private source'));assert(!JSON.stringify(f.values).includes('password'));
});
