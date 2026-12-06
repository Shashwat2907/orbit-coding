import test from 'node:test';
import assert from 'node:assert/strict';
import {postgresSyncPreflight} from '../lib/server/postgres-sync-preflight.ts';
import {ownedTransaction,type TransactionalSql} from '../lib/server/postgres-repository.ts';
import {PostgresRuntimeValues} from '../lib/server/postgres-runtime-values.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {learningStorage,alice} from './fixtures/learning-storage.ts';
import {workerStorage,workerState} from './fixtures/worker-storage.ts';

const now=Date.parse('2026-11-02T08:00:00Z');
test('cold idle checks transfer compact fields, wake for changed revisions and retain late editor activity',async t=>{
 const state=initialWorkspace();state.messages=Array.from({length:500},(_,i)=>({id:'large-'+i,role:'assistant',text:'private history '.repeat(500),timestamp:'2026-11-01T08:00:00Z',intent:'hint',evidenceIds:[]}));
 const f=await learningStorage('postgres',state,initialWorkspace());
 try{
  const values=new PostgresRuntimeValues(f.sql!);
  await values.write(alice,'last-sync',{lastRun:new Date(now).toISOString(),observedRevision:state.revision,activityVersion:'0'});
  let bytes=0;
  const tracked:TransactionalSql={transaction:run=>f.sql!.transaction(tx=>run({query:async<R>(sql:string,args?:unknown[])=>{const result=await tx.query<R>(sql,args);bytes+=Buffer.byteLength(JSON.stringify(result.rows));assert(!JSON.stringify(result.rows).includes('private history'));return result;}}))};
  for(let i=0;i<60;i++){
   const status=await postgresSyncPreflight(tracked,alice,now+i*1000);assert.equal(status?.reason,'idle');assert.equal(status?.shouldRun,false);
  }
  assert(bytes<18000);t.diagnostic(JSON.stringify({coldIdleChecks:60,returnedJsonBytes:bytes,largeHistoryLoaded:false}));
  const changed=(await f.repository.load(alice))!;changed.messages[0].text='a real edit';assert(await f.repository.commit(alice,changed,changed.revision));changed.revision++;
  assert.equal((await postgresSyncPreflight(f.sql!,alice,now))?.reason,'changed');
  await values.write(alice,'last-sync',{lastRun:new Date(now).toISOString(),observedRevision:changed.revision,activityVersion:'0'});
  await ownedTransaction(f.sql!,alice,tx=>tx.query("INSERT INTO orbit_runtime.editing_activity(owner,day,version) VALUES($1,'2026-11-02',1)",[alice]));
  const late=await postgresSyncPreflight(f.sql!,alice,now);assert.equal(late?.shouldRun,true);assert.equal(late?.activityVersion,'1');
 }finally{await f.close();}
});

test('quota-exhausted pending jobs and active coaching do not force a full history read every idle poll',async()=>{
 const state=initialWorkspace();state.settings.aiConsent=true;state._credentials={GEMINI_API_KEY:'sealed-test-only'};state.aiUsage={date:'2026-11-02',count:30,operations:{analysis:30,coaching:0,transcription:0,speech:0}};
 state.jobs=Array.from({length:50},(_,i)=>({id:'due-'+i,kind:'analysis',payload:{attemptId:'a',privateContent:'must never transfer'},status:'pending',attempts:0,nextAt:'2026-11-02T07:00:00Z'}));
 const f=await learningStorage('postgres',state,initialWorkspace());
 try{
  const values=new PostgresRuntimeValues(f.sql!);
  await values.write(alice,'last-sync',{lastRun:new Date(now).toISOString(),observedRevision:state.revision,activityVersion:'0'});
  assert.equal((await postgresSyncPreflight(f.sql!,alice,now))?.reason,'idle');
  const next=(await f.repository.load(alice))!;next.aiUsage.operations!.analysis=29;assert(await f.repository.commit(alice,next,next.revision));next.revision++;
  await values.write(alice,'last-sync',{lastRun:new Date(now).toISOString(),observedRevision:next.revision,activityVersion:'0'});
  assert.equal((await postgresSyncPreflight(f.sql!,alice,now))?.reason,'due_ai');
  next.activeCoachRequest={id:'active',expiresAt:'2026-11-02T08:02:00Z'};assert(await f.repository.commit(alice,next,next.revision));next.revision++;
  await values.write(alice,'last-sync',{lastRun:new Date(now).toISOString(),observedRevision:next.revision,activityVersion:'0'});
  assert.equal((await postgresSyncPreflight(f.sql!,alice,now))?.reason,'idle');
  assert.equal((await postgresSyncPreflight(f.sql!,alice,now+86400000))?.shouldRun,true);
 }finally{await f.close();}
});

test('the actual synchronization flow skips idle browser requests before loading history, providers or AI',async()=>{
 const state=workerState(false);state.jobs=[];
 for(const c of state.connections){c.lastSync=new Date().toISOString();c.nextSync=new Date(Date.now()+3600000).toISOString();}
 const f=await workerStorage(state);f.stateControl.preflight=true;
 try{
  const first=await f.sync.synchronize(alice,{skipIdle:true,source:'browser'});assert.equal(first.running,false);
  const stamp=await f.values.read(alice,'last-sync');assert.equal(stamp?.source,'browser');assert.equal(stamp?.observedRevision,await f.repository.readRevision(alice));
  const load=f.store.load;f.store.load=async()=>{throw Error('Idle request must not load full history, even on a cold server');};
  for(let i=0;i<10;i++){
   const result=await f.sync.synchronize(alice,{skipIdle:true,source:'browser'});assert.equal(result.running,true);assert.equal('skipped' in result?result.skipped:undefined,'idle');
  }
  f.store.load=load;assert.equal(f.requests.length,0);assert.equal(f.providers.length,0);
  assert.equal(await f.repository.readRevision(alice),state.revision);
 }finally{await f.close();}
});


test('a connected platform becomes due without a capture or a workspace edit',async()=>{
 const state=workerState(false);
 state.jobs=[];
 state.identity!.handles={leetcode:'fixture'};
 for(const connection of state.connections)connection.lastSync=new Date(now).toISOString();
 const f=await learningStorage('postgres',state,initialWorkspace());
 try{
  const values=new PostgresRuntimeValues(f.sql!);
  await values.write(alice,'last-sync',{lastRun:new Date(now).toISOString(),observedRevision:state.revision,activityVersion:'0'});
  assert.equal((await postgresSyncPreflight(f.sql!,alice,now+14*60_000))?.reason,'idle');
  assert.equal((await postgresSyncPreflight(f.sql!,alice,now+15*60_000))?.reason,'due_provider');
 }finally{await f.close();}
});

test('a saved GitHub handle and stale repository refresh time do not wake synchronization',async()=>{
 const state=workerState(false);
 state.jobs=[];
 state.identity!.handles={github:'fixture'};
 const github=state.connections.find(connection=>connection.id==='github')!;
 github.selectedRepos=['fixture/saved'];
 github.lastSync='2026-11-01T00:00:00Z';
 const f=await learningStorage('postgres',state,initialWorkspace());
 try{
  const values=new PostgresRuntimeValues(f.sql!);
  await values.write(alice,'last-sync',{lastRun:new Date(now).toISOString(),observedRevision:state.revision,activityVersion:'0'});
  const status=await postgresSyncPreflight(f.sql!,alice,now);
  assert.equal(status?.reason,'idle');
  assert.equal(status?.shouldRun,false);
  assert.deepEqual((await f.repository.load(alice))?.connections.find(connection=>connection.id==='github')?.selectedRepos,['fixture/saved']);
 }finally{await f.close();}
});
