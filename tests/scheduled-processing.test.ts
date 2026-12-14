import test from 'node:test';
import assert from 'node:assert/strict';
import {scheduledProcessing,nextDailyProcessing,type ScheduledDependencies} from '../lib/server/scheduled-processing.ts';
import {databaseUsage,type DatabaseUsage} from '../lib/domain/database-usage.ts';
import type {SyncGuard} from '../lib/server/sync-runner.ts';
import {observeScheduledTransfer} from '../lib/server/scheduled-transfer.ts';

const owner='11111111-1111-4111-8111-111111111111',secret='test_'.repeat(12);
const env={CRON_SECRET:secret,ORBIT_SCHEDULED_PROCESSING_ENABLED:'1',ORBIT_AUTH_PROVIDER:'self-hosted',ORBIT_PUBLIC_SIGNUP_ENABLED:'0',ORBIT_ALLOWED_USER_IDS:owner,ORBIT_APP_ORIGIN:'https://orbit-coding.vercel.app',ORBIT_MANAGED_DATABASE_HOST:'ep-fixture.neon.tech',CREDENTIAL_KEY:Buffer.alloc(32,1).toString('base64')};
const request=(token=secret,query='')=>new Request('https://orbit-coding.vercel.app/api/internal/process'+query,{headers:{Authorization:'Bearer '+token}});
function fixture(){
 let time=Date.parse('2026-11-02T02:59:00.000Z'),reads=0,calls=0,mode='complete';
 let usage:DatabaseUsage|undefined;
 let saved:Record<string,unknown>|null=null;
 const logs:Record<string,string|number>[]=[];
 const guard:SyncGuard={token:'fenced-fixture',signal:new AbortController().signal,check(){}};
 const deps:ScheduledDependencies={now:()=>time,log:event=>logs.push(event),revision:async id=>{assert.equal(id,owner);reads++;return 1;},read:async()=>saved,
  write:async(id,key,value,token)=>{assert.equal(id,owner);assert.equal(token,guard.token);if(key==='worker-status')saved=value;},
  synchronize:async(id,options)=>{
   assert.equal(id,owner);assert.equal(options.timeoutMs,150000);assert(!Object.hasOwn(options,'analysisBatch'));
   if(!await options.beforeStart?.(guard))return {running:true};calls++;
   if(mode==='fail'){await options.onFailure?.(guard,{stage:'provider refresh',code:'unavailable'});throw new Error('Do not expose provider content or secrets');}
   if(mode==='pause'){
    try{await options.onDeferred?.(guard,usage??paused());}
    catch(error){await options.onFailure?.(guard,{stage:'deferred processing',code:'unavailable'});throw error;}
    return {running:true};
   }
   if(mode==='observe')options.onProviderObservation?.('leetcode',{
    handle:'private-handle',checkedAt:new Date(time).toISOString(),outcome:'complete',returned:7,
    latestSavedSubmissionAt:'2025-01-01T00:00:00Z',
   });
   await options.onComplete?.({running:false,changed:false,pending:4,connections:[]},guard);return {running:false};
  },
 };
 return {deps,logs,guard,setUsage(value:DatabaseUsage){usage=value;},get reads(){return reads;},get calls(){return calls;},get saved(){return saved;},setSaved(value:Record<string,unknown>){saved=value;},setTime(value:string){time=Date.parse(value);},setMode(value:string){mode=value;}};
}

test('scheduled processing rejects absent, weak and wrong secrets before any storage access',async()=>{
 const f=fixture();
 for(const [token,settings] of [['wrong',env],[secret,{...env,CRON_SECRET:'short'}],[secret,{...env,CRON_SECRET:undefined}]] as const){
  const response=await scheduledProcessing(request(token),settings,f.deps);assert.equal(response.status,401);assert.equal(response.headers.get('cache-control'),'private, no-store');
 }
 assert.equal(f.reads,0);assert.equal(f.calls,0);
});
test('the scheduled route refuses disabled/public/multi-owner configuration and caller account selectors',async()=>{
 const f=fixture();
 for(const settings of [{...env,ORBIT_SCHEDULED_PROCESSING_ENABLED:'0'},{...env,ORBIT_ALLOWED_USER_IDS:''},{...env,ORBIT_PUBLIC_SIGNUP_ENABLED:'1'},{...env,ORBIT_AUTH_PROVIDER:'supabase'},{...env,ORBIT_ALLOWED_USER_IDS:owner+',22222222-2222-4222-8222-222222222222'}]){
  assert.equal((await scheduledProcessing(request(),settings,f.deps)).status,503);
 }
 assert.equal((await scheduledProcessing(request(secret,'?owner=someone'),env,f.deps)).status,400);
 assert.equal(f.reads,0);assert.equal(f.calls,0);
});
test('one daily pass records truthful actual completion, retains pending work and skips duplicate invocations',async()=>{
 const f=fixture();
 const response=await scheduledProcessing(request(),env,f.deps);
 assert.equal(response.status,200);assert.deepEqual(await response.json(),{completed:1,failed:0,waiting:0});
 assert.equal(f.calls,1);assert.equal(f.saved?.lastSuccessAt,'2026-11-02T02:59:00.000Z');
 assert.equal(f.saved?.nextRun,'2026-11-03T02:00:00.000Z');assert.equal(f.saved?.pending,4);assert.equal(f.saved?.source,'vercel-cron');
 assert.equal((await scheduledProcessing(request(),env,f.deps)).status,200);assert.equal(f.calls,1);
 // Tomorrow can arrive earlier within the provider's hourly scheduling window.
 f.setTime('2026-11-03T02:01:00.000Z');await scheduledProcessing(request(),env,f.deps);assert.equal(f.calls,2);
});
test('quota pauses preserve last actual success and do not pretend that work completed',async()=>{
 const f=fixture();f.setMode('pause');f.setSaved({lastRun:'2026-11-01T02:00:00.000Z',lastSuccessAt:'2026-11-01T02:00:00.000Z',nextRun:'2026-11-02T02:00:00.000Z',status:'completed',failures:0});
 const response=await scheduledProcessing(request(),env,f.deps);assert.equal(response.status,200);
 assert.deepEqual(await response.json(),{completed:0,failed:0,waiting:1});assert.equal(f.saved?.status,'paused');assert.equal(f.saved?.lastSuccessAt,'2026-11-01T02:00:00.000Z');assert.equal(f.saved?.nextRun,'2026-11-03T02:00:00.000Z');
});
test('failed runs return a retryable status without exposing account or provider details',async()=>{
 const f=fixture();f.setMode('fail');const response=await scheduledProcessing(request(),env,f.deps);
 assert.equal(response.status,503);assert.deepEqual(await response.json(),{completed:0,failed:1,waiting:0});
 assert.equal(f.saved?.status,'retrying');assert.equal(f.saved?.lastSuccessAt,undefined);assert.equal(f.saved?.nextRun,'2026-11-03T02:00:00.000Z');
 assert.deepEqual(f.saved?.scheduledTransferDays,[{date:'2026-11-02',mode:'full',status:'retrying',transfer:null}]);
 assert(!JSON.stringify(f.logs).includes('provider content'));assert(!JSON.stringify(f.logs).includes(owner));
});
test('a failed locked pre-check keeps the previous scheduled proof, transfer total and daily samples',async()=>{
 const f=fixture(),read=f.deps.read;
 const scheduledRun={mode:'full',startedAt:'2026-11-01T02:00:00.000Z',providers:{leetcode:{outcome:'complete'}}};
 const scheduledTransferMonth={period:'2026-11-01',runs:1,bytes:100,queries:4,transactions:2};
 const scheduledTransferDays=[{date:'2026-11-01',mode:'full',status:'completed',transfer:{bytes:100,queries:4,transactions:2}}];
 f.setSaved({nextRun:'2026-11-02T02:00:00.000Z',failures:0,scheduledRun,scheduledTransferMonth,scheduledTransferDays});
 let reads=0;
 f.deps.read=async owner=>{if(++reads===2)throw new Error('Locked pre-check failed');return read(owner);};
 f.deps.synchronize=async(_owner,options)=>{
  try{await options.beforeStart?.(f.guard);}
  catch(error){await options.onFailure?.(f.guard);throw error;}
  throw new Error('Expected the pre-check to fail');
 };
 assert.equal((await scheduledProcessing(request(),env,f.deps)).status,503);
 assert.equal(f.saved?.status,'retrying');
 assert.deepEqual(f.saved?.scheduledRun,scheduledRun);
 assert.deepEqual(f.saved?.scheduledTransferMonth,scheduledTransferMonth);
 assert.deepEqual(f.saved?.scheduledTransferDays,scheduledTransferDays);
});
test('the next daily window handles exact boundaries and month/year rollover',()=>{
 for(const [now,expected] of [['2026-11-02T01:59:59Z','2026-11-02T02:00:00.000Z'],['2026-11-02T02:00:00Z','2026-11-03T02:00:00.000Z'],['2026-12-31T23:59:00Z','2027-01-01T02:00:00.000Z']])assert.equal(nextDailyProcessing(Date.parse(now)),expected);
});

test('unsupported methods and pre-cancelled runs do not read storage',async()=>{
 const f=fixture();
 assert.equal((await scheduledProcessing(new Request(request(),{method:'HEAD'}),env,f.deps)).status,405);
 const controller=new AbortController();controller.abort();
 assert.equal((await scheduledProcessing(new Request(request(),{signal:controller.signal}),env,f.deps)).status,503);
 assert.equal(f.reads,0);assert.equal(f.calls,0);
});

const importEnv={...env,ORBIT_DAILY_IMPORT_CEILING_BYTES:'4000000000'};
function paused(bytes=2_900_493_033){
 return databaseUsage({enabled:true,budgetBytes:1_000_000_000},{bytes,queries:1,transactions:1},Date.parse('2026-11-02T02:59:00Z'));
}
test('tight budget reserves one daily import under the existing lease and leaves analysis paused',async()=>{
 const f=fixture();f.setMode('pause');f.setUsage(paused(3_999_000_000));
 const lastSuccessAt='2026-11-01T02:30:00.000Z';
 f.setSaved({lastSuccessAt,nextRun:'2026-11-02T02:00:00.000Z',failures:0});
 let imports=0;
 f.deps.importSubmissions=async(id,guard)=>{
  assert.equal(id,owner);assert.equal(guard,f.guard);
  assert.equal(f.saved?.status,'paused');assert.equal(f.saved?.reason,'database_budget');
  assert.equal(f.saved?.lastSuccessAt,lastSuccessAt);
  assert.equal(f.saved?.nextRun,imports?'2026-11-04T02:00:00.000Z':'2026-11-03T02:00:00.000Z');
  imports++;
 };
 for(let i=0;i<2;i++){
  const response=await scheduledProcessing(request(),importEnv,f.deps);
  assert.deepEqual(await response.json(),{completed:0,failed:0,waiting:1});
 }
 assert.equal(imports,1);assert.equal(f.calls,1);
 f.setTime('2026-11-03T02:01:00Z');f.setUsage(paused(900_000_000));
 assert.equal((await scheduledProcessing(request(),importEnv,f.deps)).status,200);assert.equal(imports,2);
});
test('no extra fetch on normal days, before the window, with an invalid ceiling or without measured headroom',async()=>{
 const f=fixture();let imports=0;f.deps.importSubmissions=async()=>{imports++;};
 await scheduledProcessing(request(),importEnv,f.deps);assert.equal(f.saved?.status,'completed');assert.equal(imports,0);
 for(const [usage,ceiling,early] of [
  [paused(),undefined],[paused(),'4000000001'],[paused(),'4e9'],[paused(),'0'],[paused(),'not-a-number'],
  [paused(3_999_000_001),'4000000000'],[paused(),'2901000000'],[paused(),'4000000000',true],
  ...([{state:'unavailable'},{period:'2026-10-01'},{enabled:false},{queries:NaN},{transactions:-1},
   {estimatedBytes:0},{pauseBytes:0},{optionalWorkPaused:false}] as Partial<DatabaseUsage>[]).map(overrides=>[{...paused(),...overrides},'4000000000'] as const),
 ] as const){
  const run=fixture();run.setMode('pause');run.setUsage(usage);
  if(early)run.setTime('2026-11-02T01:59:00Z');
  run.deps.importSubmissions=f.deps.importSubmissions;
  const response=await scheduledProcessing(request(),{...env,ORBIT_DAILY_IMPORT_CEILING_BYTES:ceiling},run.deps);
  assert.equal(response.status,200);assert.equal(run.saved?.status,'paused');assert.equal(imports,0);
 }
});
test('failed reservation or lost lease prevents requests and a failed import cannot spend the same day twice',async()=>{
 for(const failure of ['write','lease','provider']){
  const f=fixture();f.setMode('pause');let imports=0;
  const write=f.deps.write;
  f.deps.write=async(...args)=>{
   if(failure==='write')throw new Error('cannot reserve');
   await write(...args);
   if(failure==='lease')f.guard.check=()=>{throw new Error('lost lease');};
  };
  f.deps.importSubmissions=async()=>{imports++;throw new Error('private details');};
  const response=await scheduledProcessing(request(),importEnv,f.deps);
  assert.equal(response.status,503);assert.equal(imports,failure==='provider'?1:0);
  assert(!JSON.stringify(f.logs).includes('private details'));
  if(failure==='provider'){
   assert.equal(f.saved?.status,'retrying');
   await scheduledProcessing(request(),importEnv,f.deps);assert.equal(imports,1);
  }
 }
});

test('scheduled receipts attribute only this run and count a measured daily sample once',async()=>{
 const f=fixture();f.setMode('pause');
 const revision=f.deps.revision,read=f.deps.read,write=f.deps.write;
 const sample=(bytes:number)=>observeScheduledTransfer(owner,{bytes,queries:1,transactions:1});
 f.deps.revision=async id=>{sample(100);return revision(id);};
 f.deps.read=async id=>{sample(10);return read(id);};
 f.deps.write=async(...args)=>{sample(5);await write(...args);};
 f.deps.importSubmissions=async(_owner,_guard,startedAt)=>{
  assert.equal(startedAt,'2026-11-02T02:59:00.000Z');
  assert.deepEqual(f.saved?.scheduledRun,{mode:'recent',startedAt,providers:{},transfer:{bytes:130,queries:4,transactions:4}});
  assert.deepEqual(f.saved?.scheduledTransferMonth,{period:'2026-11-01',runs:0,bytes:0,queries:0,transactions:0});
  assert.deepEqual(f.saved?.scheduledTransferDays,[]);
  sample(60);
 };
 const first=await scheduledProcessing(request(),importEnv,f.deps);
 assert.deepEqual(await first.json(),{completed:0,failed:0,waiting:1});
 assert.deepEqual(f.saved?.scheduledRun,{
  mode:'recent',startedAt:'2026-11-02T02:59:00.000Z',finishedAt:'2026-11-02T02:59:00.000Z',
  providers:{},transfer:{bytes:195,queries:6,transactions:6},
 });
 assert.deepEqual(f.saved?.scheduledTransferMonth,{period:'2026-11-01',runs:1,bytes:195,queries:6,transactions:6});
 const recent={date:'2026-11-02',mode:'recent',status:'paused',transfer:{bytes:195,queries:6,transactions:6}};
 assert.deepEqual(f.saved?.scheduledTransferDays,[recent]);
 await scheduledProcessing(request(),importEnv,f.deps);
 assert.deepEqual(f.saved?.scheduledTransferMonth,{period:'2026-11-01',runs:1,bytes:195,queries:6,transactions:6});
 assert.deepEqual(f.saved?.scheduledTransferDays,[recent]);
 f.setTime('2026-11-03T02:01:00Z');f.setUsage({...paused(),state:'unavailable'});
 await scheduledProcessing(request(),importEnv,f.deps);
 assert.deepEqual(f.saved?.scheduledRun,{
  mode:'blocked',startedAt:'2026-11-03T02:01:00.000Z',finishedAt:'2026-11-03T02:01:00.000Z',
  providers:{},transfer:{bytes:130,queries:4,transactions:4},
 });
 assert.deepEqual(f.saved?.scheduledTransferMonth,{period:'2026-11-01',runs:2,bytes:325,queries:10,transactions:10});
 assert.deepEqual(f.saved?.scheduledTransferDays,[
  {date:'2026-11-03',mode:'blocked',status:'paused',transfer:{bytes:130,queries:4,transactions:4}},recent,
 ]);
 f.setTime('2026-12-01T02:01:00Z');f.setMode('observe');
 const response=await scheduledProcessing(request(),importEnv,f.deps);
 assert.deepEqual(await response.json(),{completed:1,failed:0,waiting:0});
 assert.deepEqual(f.saved?.scheduledRun,{
  mode:'full',startedAt:'2026-12-01T02:01:00.000Z',finishedAt:'2026-12-01T02:01:00.000Z',
  providers:{leetcode:{checkedAt:'2026-12-01T02:01:00.000Z',outcome:'complete',returned:7}},
  transfer:{bytes:125,queries:4,transactions:4},
 });
 assert.deepEqual(f.saved?.scheduledTransferMonth,{period:'2026-12-01',runs:1,bytes:125,queries:4,transactions:4});
 assert.deepEqual(f.saved?.scheduledTransferDays,[
  {date:'2026-12-01',mode:'full',status:'completed',transfer:{bytes:125,queries:4,transactions:4}},
 ]);
 assert(!JSON.stringify(f.saved).includes('private-handle'));
});

test('daily samples keep only the last seven UTC dates across gaps and year rollover',async()=>{
 const f=fixture(),revision=f.deps.revision;
 let bytes=10;
 f.deps.revision=async id=>{
  observeScheduledTransfer(id,{bytes:bytes++,queries:1,transactions:1});
  return revision(id);
 };
 const dates=['2026-12-26','2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03'];
 for(const date of dates){
  f.setTime(date+'T02:59:00Z');
  assert.equal((await scheduledProcessing(request(),env,f.deps)).status,200);
  if(date==='2027-01-02')assert.equal((f.saved?.scheduledTransferDays as unknown[]).length,6);
 }
 const days=dates.slice(1).map((date,index)=>({
  date,mode:'full',status:'completed',transfer:{bytes:index+11,queries:1,transactions:1},
 })).reverse();
 assert.deepEqual(f.saved?.scheduledTransferDays,days);
 assert(Buffer.byteLength(JSON.stringify(days))<2_000);

 f.setSaved({...f.saved,nextRun:'2027-01-03T02:00:00.000Z'});
 f.setTime('2027-01-03T03:00:00Z');
 assert.equal((await scheduledProcessing(request(),env,f.deps)).status,200);
 assert.deepEqual(f.saved?.scheduledTransferDays,[
  {...days[0],transfer:{bytes:18,queries:1,transactions:1}},...days.slice(1),
 ]);
});

test('daily samples project valid stored entries and preserve unavailable measurement as null',async()=>{
 const f=fixture();
 const previous={date:'2026-11-01',mode:'full',status:'completed',transfer:{bytes:5,queries:1,transactions:1}};
 f.setSaved({nextRun:'2026-11-02T02:00:00.000Z',failures:0,scheduledTransferDays:[
  {...previous,provider:'private',transfer:{...previous.transfer,sql:'private'}},
  {...previous,date:'2026-11-00'},
  {...previous,date:'2026-11-03'},
  {...previous,date:'2026-10-31',mode:'arbitrary'},
  {...previous,date:'2026-10-30',status:'arbitrary'},
  {...previous,date:'2026-10-29',transfer:{...previous.transfer,bytes:Number.MAX_SAFE_INTEGER+1}},
  {...previous,date:'2026-10-28',transfer:undefined},
  {...previous,date:'2026-10-27'},
 ]});
 assert.equal((await scheduledProcessing(request(),env,f.deps)).status,200);
 assert.deepEqual(f.saved?.scheduledTransferDays,[
  {date:'2026-11-02',mode:'full',status:'completed',transfer:null},previous,
 ]);
});

test('the UTC start date anchors the full checkpoint and final sample across midnight',async()=>{
 const f=fixture(),previous={date:'2026-12-25',mode:'recent',status:'paused',transfer:null};
 const startedAt='2026-12-31T23:59:59.999Z';
 f.setTime(startedAt);
 f.setSaved({nextRun:startedAt,failures:0,scheduledRun:{mode:'full',startedAt},scheduledTransferDays:[previous]});
 f.deps.synchronize=async(_owner,options)=>{
  assert(await options.beforeStart?.(f.guard));
  f.setTime('2027-01-01T00:00:00.000Z');
  const checkpoint=options.scheduledProviderCheckpoint?.('leetcode',{handle:'private',checkedAt:startedAt,outcome:'complete'});
  assert.deepEqual(checkpoint?.scheduledTransferDays,[previous]);
  await options.onComplete?.({running:false,changed:false,pending:0,connections:[]},f.guard);
  return {running:false};
 };
 assert.equal((await scheduledProcessing(request(),env,f.deps)).status,200);
 assert.deepEqual(f.saved?.scheduledTransferDays,[
  {date:'2026-12-31',mode:'full',status:'completed',transfer:null},previous,
 ]);
 assert.deepEqual(f.saved?.scheduledRun,{
  mode:'full',startedAt:'2026-12-31T23:59:59.998Z',finishedAt:'2027-01-01T00:00:00.000Z',providers:{},transfer:null,
 });
});

test('an interrupted recent pass leaves the prior daily samples through its reservation',async()=>{
 const f=fixture(),stop=new AbortController();
 const previous=[{date:'2026-11-01',mode:'full',status:'completed',transfer:null}];
 f.setSaved({nextRun:'2026-11-02T02:00:00.000Z',failures:0,scheduledTransferDays:previous});
 f.setMode('pause');
 f.guard.check=()=>stop.signal.throwIfAborted();
 f.deps.importSubmissions=async()=>{
  assert.deepEqual(f.saved?.scheduledTransferDays,previous);
  stop.abort();
 };
 const response=await scheduledProcessing(new Request(request(),{signal:stop.signal}),importEnv,f.deps);
 assert.equal(response.status,503);
 assert.deepEqual(f.saved?.scheduledTransferDays,previous);
 assert.equal((f.saved?.scheduledRun as {finishedAt?:string}).finishedAt,undefined);
});

test('a failed final status save cannot replace an earlier sample during failure bookkeeping',async()=>{
 const f=fixture(),write=f.deps.write;
 const previous=[{date:'2026-11-02',mode:'blocked',status:'paused',transfer:null}];
 f.setSaved({nextRun:'2026-11-02T02:00:00.000Z',failures:0,scheduledTransferDays:previous});
 f.deps.write=async(...args)=>{
  if(args[1]==='worker-status'&&args[2].status==='completed')throw new Error('Status write failed');
  return write(...args);
 };
 f.deps.synchronize=async(_owner,options)=>{
  assert(await options.beforeStart?.(f.guard));
  try{await options.onComplete?.({running:false,changed:false,pending:0,connections:[]},f.guard);}
  catch(error){await options.onFailure?.(f.guard);throw error;}
  throw new Error('Expected final status save to fail');
 };
 assert.equal((await scheduledProcessing(request(),env,f.deps)).status,503);
 assert.equal(f.saved?.status,'retrying');
 assert.deepEqual(f.saved?.scheduledTransferDays,previous);
});
