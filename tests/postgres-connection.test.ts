import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {PgTransactionalSql, postgresConfiguration, type ConnectionPool} from '../lib/server/postgres-connection.ts';
import {TransferMeter,type TransferSample,type TransferLedger} from '../lib/server/transfer-meter.ts';

function fixture(options: {role?: Record<string,unknown>; fail?: string; rollbackFails?: boolean} = {}) {
  const calls: {sql:string; parameters?:unknown[]}[] = [], releases:boolean[] = [];
  const role={name:'orbit_app',rolsuper:false,rolbypassrls:false,rolcreaterole:false,rolcreatedb:false,
    browser_anon:false,browser_auth:false,elevated_membership:false,...options.role};
  const client={query:async(sql:string,parameters?:unknown[])=>{
    calls.push({sql,parameters});
    if (sql===options.fail || (sql==='ROLLBACK' && options.rollbackFails)) throw Object.assign(new Error('private row / password / SQL details'),{code:'40001'});
    return {rows:sql.includes('FROM pg_roles')?[role]:[{value:1}]};
  },release:(destroy=false)=>{releases.push(destroy);}};
  const pool:ConnectionPool={connect:async()=>client,end:async()=>{}};
  return {calls,releases,connection:new PgTransactionalSql(pool)};
}

test('production pool configuration requires restricted credentials, verified TLS and bounded connections',()=>{
  const url='postgresql://orbit_app.project:private-test-password@database.invalid:5432/postgres';
  const cfg=postgresConfiguration({ORBIT_DATABASE_URL:url,ORBIT_DATABASE_CA:'test-ca'});
  assert.equal(cfg.max,5);assert.equal(cfg.connectionTimeoutMillis,5000);
  assert.deepEqual(cfg.ssl,{rejectUnauthorized:true,ca:'test-ca'});
  assert(!cfg.connectionString?.includes('sslmode'));
  assert(postgresConfiguration({ORBIT_DATABASE_URL:url+'?sslmode=verify-full'}));
  for(const invalid of ['',url.replace('orbit_app.project','postgres'),url+'?sslmode=disable',url+'?sslmode=require',url+'?sslrootcert=anything',url.replace('postgresql:','https:')]) {
    assert.throws(()=>postgresConfiguration({ORBIT_DATABASE_URL:invalid}),error=>!String(error).includes('private-test-password'));
  }
  for(const size of ['0','21','oops','1.5']) assert.throws(()=>postgresConfiguration({ORBIT_DATABASE_URL:url,ORBIT_DATABASE_POOL_SIZE:size}));
});

test('transactions keep ownership and all work on one client, commit then release it',async()=>{
  const f=fixture();let saved:Parameters<Parameters<typeof f.connection.transaction>[0]>[0]|undefined;
  const value=await f.connection.transaction(async tx=>{
    saved=tx;
    await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    await tx.query("SELECT set_config('orbit.owner_id',$1,true)",['verified-owner']);
    return (await tx.query<{value:number}>('SELECT value')).rows[0].value;
  });
  assert.equal(value,1);assert.equal(f.calls[1].sql,'BEGIN');
  assert.equal(f.calls.at(-1)?.sql,'COMMIT');assert.deepEqual(f.releases,[false]);
  await assert.rejects(saved!.query('SELECT after_end'),/ended/);
});

test('accounting releases the core connection first, excludes its own work, and never changes a successful result',async()=>{
 const f=fixture(),saved:TransferSample[]=[];let failed=false;
 const ledger:TransferLedger={save:async(_owner,_period,_id,value)=>{assert(f.releases.length>0);saved.push({...value});if(failed)throw new Error('Accounting unavailable');},totals:async()=>{if(failed)throw new Error('Accounting unavailable');return saved.at(-1)||{bytes:0,queries:0,transactions:0};}};
 const meter=new TransferMeter(ledger,{enabled:true,budgetBytes:1_000_000});f.connection.attachTransferMeter(meter);
 assert.equal(await f.connection.transaction(async tx=>(await tx.query<{value:number}>('SELECT value')).rows[0].value,{owner:'00000000-0000-4000-8000-000000000001'}),1);
 assert.equal(saved.length,1);assert.equal(saved[0].transactions,1);assert(saved[0].bytes>0);assert(!JSON.stringify(saved).includes('orbit_app'));
 await f.connection.transaction(tx=>tx.query('SELECT accounting'),{owner:'00000000-0000-4000-8000-000000000001',measure:false});assert.equal(saved.length,1);
 failed=true;assert.equal(await f.connection.transaction(async tx=>(await tx.query<{value:number}>('SELECT value')).rows[0].value,{owner:'00000000-0000-4000-8000-000000000001'}),1);
 assert.equal((await f.connection.transferStatus('00000000-0000-4000-8000-000000000001')).state,'unavailable');
 await f.connection.close();
 const broken=fixture();broken.connection.attachTransferMeter(new TransferMeter({save:async()=>{assert.deepEqual(broken.releases,[false]);throw new Error('Accounting unavailable');},totals:async()=>{throw new Error('Accounting unavailable');}},{enabled:true,budgetBytes:1_000_000}));
 assert.equal(await broken.connection.transaction(async tx=>(await tx.query<{value:number}>('SELECT value')).rows[0].value,{owner:'00000000-0000-4000-8000-000000000001'}),1);
 assert.equal((await broken.connection.transferStatus('00000000-0000-4000-8000-000000000001')).state,'unavailable');await broken.connection.close();
});

test('failed SQL rolls back, hides private details and keeps the conflict code available',async()=>{
  const f=fixture({fail:'UPDATE progress'});
  await assert.rejects(f.connection.transaction(tx=>tx.query('UPDATE progress')),error=>{
    assert.equal((error as {code:string}).code,'40001');assert(!String(error).includes('password'));return true;
  });
  assert.equal(f.calls.at(-1)?.sql,'ROLLBACK');assert.deepEqual(f.releases,[false]);
  const broken=fixture({fail:'UPDATE progress',rollbackFails:true});
  await assert.rejects(broken.connection.transaction(tx=>tx.query('UPDATE progress')));
  assert.deepEqual(broken.releases,[true]);
});

test('unsafe roles and failed BEGIN are discarded, application errors still roll back',async()=>{
  for(const role of [{rolsuper:true},{rolbypassrls:true},{rolcreaterole:true},{rolcreatedb:true},{elevated_membership:true},
    {browser_auth:true},{browser_anon:true},{name:'postgres'}]) {
    const f=fixture({role});await assert.rejects(f.connection.transaction(async()=>{}),/not restricted/);
    assert(!f.calls.some(call=>call.sql==='BEGIN'));assert.deepEqual(f.releases,[true]);
  }
  const begin=fixture({fail:'BEGIN'});await assert.rejects(begin.connection.transaction(async()=>{}));assert.deepEqual(begin.releases,[true]);
  const app=fixture();await assert.rejects(app.connection.transaction(async()=>{throw new Error('Saved notes changed.');}),/Saved notes changed/);
  assert.equal(app.calls.at(-1)?.sql,'ROLLBACK');assert.deepEqual(app.releases,[false]);
  const noConnection=new PgTransactionalSql({connect:async()=>{throw new Error('password secret');},end:async()=>{}});
  await assert.rejects(noConnection.transaction(async()=>{}),error=>!String(error).includes('secret'));
});

test('checked-out connection resets fail safely, discard the client and permit a fresh transaction',async()=>{
 const clients:(EventEmitter&{released?:boolean})[]=[],role={name:'orbit_app',rolsuper:false,rolbypassrls:false,rolcreaterole:false,rolcreatedb:false,browser_anon:false,browser_auth:false,elevated_membership:false};
 const pool:ConnectionPool={connect:async()=>{
  const client=new EventEmitter() as EventEmitter&{released?:boolean};clients.push(client);
  return Object.assign(client,{query:async(sql:string)=>{
   if(sql==='SELECT reset'){const error=Object.assign(new Error('private connection details'),{code:'ECONNRESET'});client.emit('error',error);throw error;}
   return {rows:sql.includes('FROM pg_roles')?[role]:[{value:1}]};
  },release:(destroy=false)=>{client.released=destroy;}});
 },end:async()=>{}};
 const db=new PgTransactionalSql(pool);await assert.rejects(db.transaction(tx=>tx.query('SELECT reset')),error=>{assert(!String(error).includes('private'));return true;});
 assert.equal(clients[0].released,true);assert.equal(clients[0].listenerCount('error'),0);
 assert.equal(await db.transaction(async tx=>(await tx.query<{value:number}>('SELECT value')).rows[0].value),1);assert.equal(clients[1].released,false);assert.equal(clients[1].listenerCount('error'),0);
});

test('a disconnect between statements prevents COMMIT and never leaks the driver error',async()=>{
 const client=new EventEmitter(),calls:string[]=[],releases:boolean[]=[],role={name:'orbit_app',rolsuper:false,rolbypassrls:false,rolcreaterole:false,rolcreatedb:false,browser_anon:false,browser_auth:false,elevated_membership:false};
 const db=new PgTransactionalSql({connect:async()=>Object.assign(client,{query:async(sql:string)=>{calls.push(sql);return {rows:sql.includes('FROM pg_roles')?[role]:[]};},release:(destroy=false)=>{releases.push(destroy);}}),end:async()=>{}});
 await assert.rejects(db.transaction(async()=>{client.emit('error',new Error('private TLS details'));return 'must not commit';}),/Database request could not be completed/);
 assert(!calls.includes('COMMIT'));assert(!calls.includes('ROLLBACK'));assert.deepEqual(releases,[true]);assert.equal(client.listenerCount('error'),0);
});
