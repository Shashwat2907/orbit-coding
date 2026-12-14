import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PgTransactionalSql} from '../lib/server/postgres-connection.ts';
import {measureScheduledTransfer,observeScheduledTransfer} from '../lib/server/scheduled-transfer.ts';
import {TransferMeter,type TransferSample} from '../lib/server/transfer-meter.ts';

const role={name:'orbit_app',rolsuper:false,rolbypassrls:false,rolcreaterole:false,rolcreatedb:false,
 browser_anon:false,browser_auth:false,elevated_membership:false};
const row={note:'Private • अभ्यास 🧩'};
const size=(rows:unknown[])=>Buffer.byteLength(JSON.stringify(rows));
const sample={bytes:size([role])+size([])*2+size([row]),queries:4,transactions:1};

function fixture(meter=true){
 const db=new PgTransactionalSql({connect:async()=>({
  query:async(sql:string)=>{
   if(sql==='fail')throw new Error('Private error');
   if(sql==='invalid')return {rows:[{cannotSerialize:BigInt(1)}]};
   return {rows:sql.includes('FROM pg_roles')?[role]:sql==='read'?[row]:[]};
  },release:()=>{},
 }),end:async()=>{}});
 if(meter)db.attachTransferMeter(new TransferMeter({save:async()=>{},totals:async()=>({bytes:0,queries:0,transactions:0})},{enabled:true,budgetBytes:1_000_000}));
 return db;
}
test('scheduled costs reuse driver UTF-8 sizes, omit bookkeeping, and include successful reads before a retry',async()=>{
 const db=fixture();
 await measureScheduledTransfer('alice',async snapshot=>{
  assert.equal(snapshot(),null);
  await db.transaction(tx=>tx.query('read'),{owner:'alice',measure:false});
  await db.transaction(tx=>tx.query('read'),{owner:'bob'});
  assert.equal(snapshot(),null);
  await assert.rejects(db.transaction(async tx=>{await tx.query('read');await tx.query('fail');},{owner:'alice'}));
  const partial=snapshot();
  assert.deepEqual(partial,{bytes:sample.bytes-size([]),queries:3,transactions:1});
  await db.transaction(tx=>tx.query('read'),{owner:'alice'});
  const total=snapshot();
  assert.deepEqual(total,{bytes:2*sample.bytes-size([]),queries:7,transactions:2});
  assert.equal(partial.bytes,sample.bytes-size([]));
  assert.deepEqual(Object.keys(total).sort(),['bytes','queries','transactions']);
  assert.equal((await db.transferStatus('alice')).state,'healthy');
 });
});
test('overlapping invocations and a same-owner browser read have independent accounting',async()=>{
 const db=fixture(),both=Promise.withResolvers<void>(),resume=Promise.withResolvers<void>();
 const read=()=>db.transaction(tx=>tx.query('read'),{owner:'alice'});
 const first=measureScheduledTransfer('alice',async snapshot=>{
  await read();both.resolve();await resume.promise;return snapshot();
 });
 await both.promise;
 try{
  const second=measureScheduledTransfer('alice',async snapshot=>{await Promise.all([read(),read()]);return snapshot();});
  await read();
  assert.deepEqual(await second,{bytes:sample.bytes*2,queries:8,transactions:2});
 }finally{resume.resolve();}
 assert.deepEqual(await first,sample);
});
test('missing, invalid and overflowing samples stay unavailable and late tasks cannot change closed totals',async()=>{
 for(const invalid of ['disabled','invalid','overflow']){
  await measureScheduledTransfer('alice',async snapshot=>{
   const db=fixture(invalid!=='disabled');
   await db.transaction(tx=>tx.query(invalid),{owner:'alice'});
   if(invalid==='overflow')observeScheduledTransfer('alice',{bytes:Number.MAX_SAFE_INTEGER,queries:1,transactions:1});
   observeScheduledTransfer('alice',sample);
   assert.equal(snapshot(),null);
  });
 }
 const resume=Promise.withResolvers<void>();
 let after:Promise<TransferSample|null>|undefined;
 await measureScheduledTransfer('alice',async snapshot=>{
  observeScheduledTransfer('alice',sample);
  after=resume.promise.then(()=>{observeScheduledTransfer('alice',sample);return snapshot();});
 });
 resume.resolve();
 assert.deepEqual(await after,sample);
});
