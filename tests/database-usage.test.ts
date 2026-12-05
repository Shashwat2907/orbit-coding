import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {databaseUsage,transferConfiguration} from '../lib/domain/database-usage.ts';
import {TransferMeter,type TransferLedger,type TransferSample} from '../lib/server/transfer-meter.ts';
import {PostgresTransferLedger} from '../lib/server/postgres-transfer-usage.ts';
import {learningStorage,alice,bob} from './fixtures/learning-storage.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {ownedTransaction} from '../lib/server/postgres-repository.ts';
import {moduleAt} from './fixtures/module-at.ts';
const config={enabled:true,budgetBytes:1_000_000},now=Date.parse('2026-11-01T12:00:00Z');
function memoryLedger(){const rows=new Map<string,TransferSample>();let saves=0,fail=false;
 const ledger:TransferLedger={save:async(owner,period,id,value)=>{saves++;if(fail)throw new Error('Simulated outage');const key=owner+period+id,old=rows.get(key);rows.set(key,{bytes:Math.max(old?.bytes||0,value.bytes),queries:Math.max(old?.queries||0,value.queries),transactions:Math.max(old?.transactions||0,value.transactions)});},totals:async(owner,period)=>{if(fail)throw new Error('Simulated outage');return [...rows].filter(([key])=>key.startsWith(owner+period)).reduce((a,[,b])=>({bytes:a.bytes+b.bytes,queries:a.queries+b.queries,transactions:a.transactions+b.transactions}),{bytes:0,queries:0,transactions:0});}};
 return {ledger,rows,saves:()=>saves,fail:(value:boolean)=>{fail=value;}};
}
test('usage has conservative warning/pause thresholds, fails closed when unknown, and uses calendar UTC periods',()=>{
 assert.equal(databaseUsage(config,{bytes:699999,queries:1,transactions:1},now).state,'healthy');
 assert.equal(databaseUsage(config,{bytes:700000,queries:1,transactions:1},now).state,'warning');
 const paused=databaseUsage(config,{bytes:900000,queries:1,transactions:1},now);assert(paused.optionalWorkPaused);assert.equal(paused.period,'2026-11-01');
 assert(databaseUsage(config,null,now).optionalWorkPaused);assert.equal(databaseUsage(config,{bytes:NaN,queries:0,transactions:0},now).state,'unavailable');
 assert.equal(databaseUsage({...config,enabled:false},null,now).state,'disabled');
 assert.equal(databaseUsage(config,{bytes:999999,queries:1,transactions:1},Date.parse('2026-11-30T23:59:00Z')).recheckAt,'2026-12-01T00:00:00.000Z');
 for(const value of ['0','NaN','999999','1000000000001'])assert.throws(()=>transferConfiguration({ORBIT_TRANSFER_MONTHLY_BUDGET_BYTES:value}));
});
test('batching persists across fresh processes and months without a keepalive or duplicate retry totals',async()=>{
 const f=memoryLedger();let time=now;
 const meter=new TransferMeter(f.ledger,config,()=>time);
 await meter.observe(alice,{bytes:1000,queries:2,transactions:1});assert.equal(f.saves(),1);
 for(let i=0;i<20;i++)await meter.observe(alice,{bytes:1000,queries:2,transactions:1});assert.equal(f.saves(),1);
 assert.equal((await meter.status(alice)).estimatedBytes,21000);assert.equal(f.saves(),2);
 await meter.close();assert.equal(f.saves(),2);
 const next=new TransferMeter(f.ledger,config,()=>time);await next.observe(alice,{bytes:500,queries:1,transactions:1});assert.equal((await next.status(alice)).estimatedBytes,21500);
 assert.equal((await next.status(bob)).estimatedBytes,0);
 time=Date.parse('2026-12-01T00:00:00Z');await next.observe(alice,{bytes:50,queries:1,transactions:1});assert.equal((await next.status(alice)).estimatedBytes,50);
});
test('an accounting failure backs off, recovers without clearing pending counters, and never drops an essential result',async()=>{
 const f=memoryLedger();let time=now;f.fail(true);
 const meter=new TransferMeter(f.ledger,config,()=>time);
 for(let i=0;i<10;i++)await meter.observe(alice,{bytes:300000,queries:1,transactions:1});assert.equal(f.saves(),1);
 assert.equal((await meter.status(alice)).state,'unavailable');f.fail(false);time+=61000;
 await meter.observe(alice,{bytes:1,queries:1,transactions:1});assert.equal((await meter.status(alice)).estimatedBytes,3000001);
 const broken=new TransferMeter(f.ledger,config,()=>time);await broken.observe(alice,{bytes:-1,queries:1,transactions:1});assert.equal((await broken.status(alice)).state,'unavailable');
});
test('overlapping flushes stay monotonic and evicted counter sessions do not reuse cumulative identities',async()=>{
 const f=memoryLedger();let unblock:()=>void=()=>{};const held=new Promise<void>(resolve=>{unblock=resolve;});let hold=true;
 const ledger:TransferLedger={totals:f.ledger.totals,save:async(...args)=>{if(hold)await held;await f.ledger.save(...args);}};
 const meter=new TransferMeter(ledger,config,()=>now);
 const one=meter.observe(alice,{bytes:300000,queries:1,transactions:1}),two=meter.observe(alice,{bytes:300000,queries:1,transactions:1});
 hold=false;unblock();await Promise.all([one,two]);assert.equal((await meter.status(alice)).estimatedBytes,600000);
 for(let i=0;i<9;i++)await meter.observe('owner-'+i,{bytes:10,queries:1,transactions:1});
 await meter.observe(alice,{bytes:50,queries:1,transactions:1});assert.equal((await meter.status(alice)).estimatedBytes,600050);
});
async function sqlFixture(){const f=await learningStorage('postgres',initialWorkspace(),initialWorkspace());const db=f.sql!;
 await db.transaction(async tx=>{await tx.query('RESET ROLE');await tx.query('CREATE ROLE orbit_app');for(const statement of readFileSync('lib/server/postgres-transfer-usage.sql','utf8').split(';').filter(x=>x.trim()))await tx.query(statement);await tx.query('GRANT USAGE ON SCHEMA orbit_runtime TO orbit_app');await tx.query('SET ROLE orbit_app');});
 return {...f,ledger:new PostgresTransferLedger(db)};
}
test('real SQL ledger persists idempotent totals, isolates owners, rejects public access and survives lost acknowledgements',async()=>{
 const f=await sqlFixture();try{
  const id=crypto.randomUUID(),period='2026-11-01';await f.ledger.save(alice,period,id,{bytes:100,queries:2,transactions:1});await f.ledger.save(alice,period,id,{bytes:100,queries:2,transactions:1});
  await f.ledger.save(alice,period,id,{bytes:90,queries:1,transactions:1});assert.equal((await f.ledger.totals(alice,period)).bytes,100);assert.equal((await f.ledger.totals(bob,period)).bytes,0);
  await assert.rejects(ownedTransaction(f.sql!,bob,tx=>tx.query('INSERT INTO orbit_runtime.transfer_usage(owner,period,process_id,returned_bytes,queries,transactions) VALUES($1,$2,$3,1,1,1)',[alice,period,crypto.randomUUID()])));
  assert.equal((await f.sql!.transaction(tx=>tx.query('SELECT * FROM orbit_runtime.transfer_usage'))).rows.length,0);
  let first=true;const flaky:TransferLedger={totals:f.ledger.totals.bind(f.ledger),save:async(...args)=>{await f.ledger.save(...args);if(first){first=false;throw new Error('Lost acknowledgement');}}};
  const meter=new TransferMeter(flaky,config,()=>now);await meter.observe(alice,{bytes:300,queries:3,transactions:1});assert.equal((await meter.status(alice)).estimatedBytes,400);await meter.close();assert.equal((await f.ledger.totals(alice,period)).bytes,400);
  for(const role of ['anon','authenticated']){await f.sql!.transaction(async tx=>{await tx.query('RESET ROLE');await tx.query('SET ROLE '+role);});await assert.rejects(f.sql!.transaction(tx=>tx.query('SELECT * FROM orbit_runtime.transfer_usage')));}
 }finally{await f.close();}
});
test('usage endpoint authenticates before looking up counters and never accepts an owner override',async()=>{
 let signedIn=true,reads=0;const route=moduleAt<typeof import('../app/api/usage/route.ts')>('app/api/usage/route.ts',{
  '@/lib/server/http':{owner:async()=>{if(!signedIn)throw new Error('Sign in');return alice;},json:Response.json,endpoint:async(fn:()=>Promise<Response>)=>{try{return await fn();}catch{return Response.json({error:'Sign in'},{status:401});}}},
  '@/lib/server/storage-services':{databaseTransferStatus:async(owner:string)=>{assert.equal(owner,alice);reads++;return databaseUsage(config,{bytes:12,queries:1,transactions:1},now);}},
 });
 assert.equal((await route.GET(new Request('http://localhost:5173/api/usage?owner='+bob))).status,200);signedIn=false;assert.equal((await route.GET(new Request('http://localhost:5173/api/usage'))).status,401);assert.equal(reads,1);
});
