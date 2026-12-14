import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {processingStatus,type ProcessingRecords} from '../lib/domain/processing-status.ts';
import {moduleAt} from './fixtures/module-at.ts';
import {learningStorage,alice,bob} from './fixtures/learning-storage.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {PostgresLearningReads} from '../lib/server/postgres-learning-reads.ts';
import {PostgresRuntimeValues} from '../lib/server/postgres-runtime-values.ts';
import {PostgresSyncLeases} from '../lib/server/postgres-sync-leases.ts';
import {ownedTransaction} from '../lib/server/postgres-repository.ts';
import {databaseUsage} from '../lib/domain/database-usage.ts';

const now='2026-10-20T12:00:00.000Z';
const base:ProcessingRecords={supported:true,checkedAt:now,worker:null,leaseExpiresAt:null,jobs:[]};
const receipt={status:'completed',lastRun:'2026-10-20T11:59:00.000Z',nextRun:now,failures:0};

test('budget pauses remain distinct from successful work and the usage view describes its measurement limits',async()=>{
 const status=processingStatus({...base,worker:{status:'paused',lastRun:now,nextRun:'2026-10-20T18:00:00.000Z',failures:0}});
 assert.equal(status.state,'paused');assert.equal(status.lastSuccessAt,undefined);
 const {DatabaseUsageView}=moduleAt<typeof import('../components/ProcessingStatus')>('components/ProcessingStatus.tsx',{'react':await import('react'),'react/jsx-runtime':await import('react/jsx-runtime')});
 for(const value of [databaseUsage({enabled:true,budgetBytes:1_000_000},{bytes:750000,queries:5,transactions:1},Date.parse(now)),databaseUsage({enabled:true,budgetBytes:1_000_000},null,Date.parse(now))]){
  const html=renderToStaticMarkup(createElement(DatabaseUsageView,{usage:value}));assert.match(html,/Database usage/);assert.match(html,/not your hosting provider/);assert.match(html,/Auth traffic/);assert(!html.includes('NaN'));
  if(value.state==='unavailable')assert.match(html,/Unavailable/);
 }
});

test('processing distinguishes a recent receipt, overdue schedule, retry and unknown state without asserting liveness',()=>{
  const recent=processingStatus({...base,worker:receipt});assert.equal(recent.state,'recent');assert.equal(recent.lastSuccessAt,receipt.lastRun);
  assert.match(recent.message,/Individual updates can still be waiting/);
  assert.equal(processingStatus({...base,checkedAt:'2026-10-20T12:03:01.000Z',worker:receipt}).state,'late');
  const retry=processingStatus({...base,worker:{...receipt,status:'retrying',lastSuccessAt:'2026-10-20T11:50:00.000Z',failures:2}});
  assert.equal(retry.state,'retrying');assert.equal(retry.lastSuccessAt,'2026-10-20T11:50:00.000Z');assert.equal(retry.failures,2);
  assert.equal(processingStatus(base).state,'not_observed');
  for(const worker of [{...receipt,lastRun:'not a date'},{...receipt,nextRun:'not a date'},{...receipt,lastRun:'2026-10-21T00:00:00.000Z'},{...receipt,status:'made_up'}])assert.equal(processingStatus({...base,worker}).state,'not_observed');
});

test('a live sync reservation is distinct from worker completion; expired reservations do not imply activity',()=>{
  const busy=processingStatus({...base,leaseExpiresAt:'2026-10-20T12:02:00.000Z'});
  assert.equal(busy.state,'syncing');assert.equal(busy.lastSuccessAt,undefined);assert.match(busy.message,/completion is not yet confirmed/);
  assert.equal(processingStatus({...base,leaseExpiresAt:'2026-10-20T11:59:00.000Z'}).state,'not_observed');
  assert.equal(processingStatus({...base,worker:receipt,leaseExpiresAt:'2026-10-20T12:00:00.000Z'}).state,'recent');
});

test('queue counts separate due work, scheduled waits, setup, active claims and exhausted/manual-review jobs',()=>{
  const jobs:ProcessingRecords['jobs']=[
    {kind:'analysis',status:'pending',attempts:0,nextAt:now,count:2},
    {kind:'analysis',status:'failed',attempts:1,nextAt:'2026-10-20T13:00:00.000Z',count:3},
    {kind:'analysis',status:'running',attempts:2,nextAt:'2026-10-20T12:01:00.000Z',count:1},
    {kind:'analysis',status:'running',attempts:2,nextAt:'2026-10-20T11:59:00.000Z',count:1},
    {kind:'analysis',status:'failed',attempts:5,nextAt:now,count:1},
    {kind:'profile',status:'needs_setup',attempts:0,nextAt:now,count:10},
    {kind:'profile',status:'conflict',attempts:1,nextAt:now,count:1},
    {kind:'coaching',status:'pending',attempts:0,nextAt:null,count:1},
    {kind:'analysis',status:'done',attempts:1,nextAt:now,count:20},
  ];
  const status=processingStatus({...base,jobs});assert.equal(status.pending,20);
  assert.deepEqual(status.queue.find(row=>row.kind==='analysis'),{kind:'analysis',label:'Editorials and insights',total:8,ready:3,scheduled:3,inProgress:1,needsSetup:0,attention:1,nextAt:'2026-10-20T13:00:00.000Z'});
  assert.equal(status.queue.find(row=>row.kind==='profile')?.needsSetup,10);
  assert.equal(status.queue.find(row=>row.kind==='coaching')?.attention,1);
  const serialized=JSON.stringify(processingStatus({...base,worker:{...receipt,token:'must-not-leak',error:'private code',source:'sensitive'}}));
  assert(!serialized.includes('must-not-leak'));assert(!serialized.includes('private code'));assert(!serialized.includes('sensitive'));
});

test('managed-worker status respects its twenty-minute schedule and bounded grace window',()=>{
 const status=processingStatus({...base,worker:{...receipt,intervalSeconds:1200}});
 assert.equal(status.graceSeconds,3600);
 assert.equal(processingStatus({...base,checkedAt:'2026-10-20T12:30:00.000Z',worker:{...receipt,intervalSeconds:1200}}).state,'recent');
 assert.equal(processingStatus({...base,checkedAt:'2026-10-20T13:00:01.000Z',worker:{...receipt,intervalSeconds:1200}}).state,'late');
});

test('owned processing query returns only the current account aggregate and omits payloads and lease tokens',async()=>{
  const s=initialWorkspace();s.jobs=[{id:'a-job',kind:'analysis',status:'pending',attempts:0,nextAt:now,payload:{code:'private-source'}}];
  const f=await learningStorage('postgres',s,initialWorkspace());try{
    const values=new PostgresRuntimeValues(f.sql!),leases=new PostgresSyncLeases(f.sql!),reads=new PostgresLearningReads(f.sql!);
    await values.write(alice,'worker-status',receipt);const token=await leases.acquire(alice);assert(token);
    const own=await reads.processing(alice),other=await reads.processing(bob);
    assert.equal(own.jobs[0].count,1);assert(own.leaseExpiresAt);assert.equal(own.worker?.lastRun,receipt.lastRun);
    assert.equal(other.worker,null);assert.deepEqual(other.jobs,[]);assert.equal(other.leaseExpiresAt,null);
    assert(!JSON.stringify(own).includes('private-source'));assert(!JSON.stringify(own).includes(token));
    const expired='2000-01-01T00:00:00.000Z';await ownedTransaction(f.sql!,alice,tx=>tx.query('UPDATE orbit_runtime.sync_leases SET expires_at=$2 WHERE owner=$1',[alice,expired]));
    assert.notEqual(processingStatus(await reads.processing(alice)).state,'syncing');
  }finally{await f.close();}
});

test('processing GET authorizes before reading, never dispatches work, and returns a private allowlist',async()=>{
  let current:string|null=alice,reads=0;
  const route=moduleAt<typeof import('../app/api/processing/route.ts')>('app/api/processing/route.ts',{
    '@/lib/server/http':{owner:async()=>{if(!current)throw new Error('Unauthorized');return current;},endpoint:async(run:()=>Promise<Response>)=>{try{return await run();}catch{return Response.json({error:'Unauthorized'},{status:401});}},json:(value:unknown)=>Response.json(value,{headers:{'Cache-Control':'private, no-store'}})},
    '@/lib/server/learning-reads':{readProcessing:async(owner:string)=>{assert.equal(owner,alice);reads++;return {...base,worker:receipt};}},
    '@/lib/domain/processing-status':{processingStatus},
  });
  const response=await route.GET(new Request('http://orbit.invalid/api/processing?owner='+bob));assert.equal(response.status,200);assert.equal(reads,1);
  assert.equal(response.headers.get('Cache-Control'),'private, no-store');assert.equal((await response.json() as {state:string}).state,'recent');
  current=null;assert.equal((await route.GET(new Request('http://orbit.invalid/api/processing',{headers:{'X-Orbit-Service':'1'}}))).status,401);assert.equal(reads,1);
});

test('status presentation keeps failure, unknown, setup and unsent-extension limits explicit',async()=>{
  const {ProcessingStatusView}=moduleAt<typeof import('../components/ProcessingStatus')>('components/ProcessingStatus.tsx',{'react':await import('react'),'react/jsx-runtime':await import('react/jsx-runtime')});
  const render=(data:ReturnType<typeof processingStatus>|null,error='')=>renderToStaticMarkup(createElement(ProcessingStatusView,{data,loading:false,error,refresh(){}}));
  assert.match(render(null,'Could not load'),/role="alert"/);
  const html=render(processingStatus({...base,worker:receipt,jobs:[{kind:'profile',status:'needs_setup',nextAt:now,attempts:0,count:10}]}));
  assert.match(html,/10 need connection setup/);assert.match(html,/not a continuous connection check/);assert.match(html,/Captures still waiting inside your browser extension are not included/);
  assert.match(html,/Refresh status/);assert.match(html,/IST/);assert.match(render(processingStatus(base)),/No background run recorded/);
});

test('daily hosted receipts allow the scheduler timing window and describe closed-computer operation',async()=>{
 const worker={...receipt,source:'vercel-cron',schedule:'daily',intervalSeconds:86400,scheduleWindowSeconds:3600};
 const data=processingStatus({...base,checkedAt:'2026-10-20T12:59:00.000Z',worker});assert.equal(data.schedule,'daily');assert.equal(data.graceSeconds,3600);assert.equal(data.state,'recent');
 const late=processingStatus({...base,checkedAt:'2026-10-20T13:00:01.000Z',worker});assert.equal(late.state,'late');assert.match(late.message,/hosted scheduler/);assert(!late.message.includes('computer'));
 const {ProcessingStatusView}=moduleAt<typeof import('../components/ProcessingStatus')>('components/ProcessingStatus.tsx',{'react':await import('react'),'react/jsx-runtime':await import('react/jsx-runtime')});
 const html=renderToStaticMarkup(createElement(ProcessingStatusView,{data,loading:false,error:'',refresh:()=>{}}));
 assert.match(html,/once a day/);assert.match(html,/computer can be off/);assert.match(html,/AI replies and editorial generation use your session key when you request them/);assert.match(html,/minute-precise/);
});
