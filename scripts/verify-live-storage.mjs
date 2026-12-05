import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {Pool} from 'pg';
import {z} from 'zod';
import {postgresConfiguration,PgTransactionalSql} from '../lib/server/postgres-connection.ts';
import {inspectPostgresStorage} from '../lib/server/postgres-readiness.ts';
import {privateObjectsFromEnvironment} from '../lib/server/private-objects.ts';

// Explicit pre-import acceptance only. Database fixtures always roll back. The
// one synthetic replay object is removed before success; no learning/API jobs run.
// Never run this against a populated workspace or use a privileged DB login.
let pool,first,second,objects,owner,objectKey,stage='configuration';
let objectCreated=false,cleanupPending=false;
try {
  if(process.argv.slice(2).join(' ')!=='--probe-empty-target')throw new Error('Explicit probe flag required.');
  const allowed=(process.env.ORBIT_ALLOWED_USER_IDS||'').split(',').map(value=>value.trim()).filter(Boolean);
  if(allowed.length!==1||process.env.ORBIT_WORKER_ENABLED!=='0')throw new Error('One private account and disabled worker required.');
  owner=z.string().guid().parse(allowed[0]);
  const other=randomUUID();
  pool=new Pool({...postgresConfiguration(process.env),max:2});
  pool.on('error',()=>{});
  const connection=new PgTransactionalSql(pool);
  objects=privateObjectsFromEnvironment(process.env,connection);
  stage='schema-permissions';
  const database=await inspectPostgresStorage(connection);
  stage='private-bucket';await objects.verifyConfiguration();
  stage='database-isolation';
  first=await pool.connect();second=await pool.connect();
  await first.query('BEGIN');await second.query('BEGIN');
  await first.query("SELECT set_config('orbit.owner_id',$1,true)",[owner]);
  await second.query("SELECT set_config('orbit.owner_id',$1,true)",[owner]);
  const count=async(client)=>Number((await client.query('SELECT count(*) AS n FROM orbit_runtime.workspaces')).rows[0].n);
  assert.equal(await count(first),0,'Target must be empty.');
  await first.query('INSERT INTO orbit_runtime.workspaces(owner,revision,metadata) VALUES($1,1,$2::jsonb)',[owner,JSON.stringify({acceptanceOnly:true})]);
  assert.equal(await count(first),1);assert.equal(await count(second),0,'Uncommitted rows must stay private to their transaction.');
  await first.query("SELECT set_config('orbit.owner_id',$1,true)",[other]);
  assert.equal(await count(first),0,'Different owner must not see the test row.');
  await first.query('SAVEPOINT denied_write');
  await assert.rejects(first.query("INSERT INTO orbit_runtime.records(owner,kind,id,position,data) VALUES($1,'problems','acceptance-probe',0,'{}')",[owner]),error=>error.code==='42501');
  await first.query('ROLLBACK TO SAVEPOINT denied_write');
  await first.query("SELECT set_config('orbit.owner_id',$1,true)",[owner]);
  await first.query('SAVEPOINT denied_reassignment');
  await assert.rejects(first.query('UPDATE orbit_runtime.workspaces SET owner=$1 WHERE owner=$2',[other,owner]),error=>error.code==='42501');
  await first.query('ROLLBACK TO SAVEPOINT denied_reassignment');
  const lock=randomBytes(8).readBigInt64BE().toString();
  const acquire=async(client)=>(await client.query('SELECT pg_try_advisory_xact_lock($1::bigint) AS acquired',[lock])).rows[0].acquired;
  assert.equal(await acquire(first),true);assert.equal(await acquire(second),false);
  await first.query('ROLLBACK');assert.equal(await acquire(second),true);
  assert.equal(await count(second),0,'Probe must not leave a workspace behind.');
  await second.query('ROLLBACK');
  const unset=(await first.query("SELECT nullif(current_setting('orbit.owner_id',true),'') AS owner")).rows[0].owner;
  assert.equal(unset,null,'Ownership must not leak after transaction rollback.');
  stage='private-object-roundtrip';
  objectKey=owner+'/replay/acceptance-'+randomUUID()+'.json';
  const bytes=Buffer.from(JSON.stringify({acceptanceOnly:true}));
  // Mark before upload so a lost acknowledgement still triggers cleanup.
  objectCreated=true;
  await objects.putImmutable(owner,objectKey,bytes,'application/json');
  assert.deepEqual(await objects.get(owner,objectKey),new Uint8Array(bytes));
  await objects.putImmutable(owner,objectKey,bytes,'application/json');
  await assert.rejects(objects.putImmutable(owner,objectKey,Buffer.from('different'),'text/plain'));
  await assert.rejects(objects.get(other,objectKey));
  const anonymous=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(url,init)=>fetch(url,{...init,signal:AbortSignal.timeout(20000)})}});
  const denied=await anonymous.storage.from(process.env.ORBIT_PRIVATE_BUCKET).download(objectKey);
  assert(denied.error&&!denied.data,'Anonymous clients must not read the private probe.');
  stage='probe-cleanup';await objects.removeReplay(owner,[objectKey]);objectCreated=false;
  assert.equal(await objects.get(owner,objectKey),null);
  console.log(JSON.stringify({connectionVerified:true,verifiedTls:true,database,
    twoClientTransactions:true,foreignOwnerReadDenied:true,foreignOwnerWriteDenied:true,
    ownerReassignmentDenied:true,transactionContextReset:true,privateObjectRoundtrip:true,
    immutableRetry:true,anonymousObjectReadDenied:true,probeCleaned:true,
    persistedLearningRecords:0,cutover:false}));
} catch(error) {
  const code=/^[A-Z0-9_]{2,64}$/.test(error?.code||'')?error.code:undefined;
  console.error(JSON.stringify({storageAcceptanceFailed:true,stage,...(code?{code}:{}),cutover:false}));
  process.exitCode=1;
} finally {
  for(const client of [first,second])if(client){try{await client.query('ROLLBACK');}catch{}client.release(true);}
  if(objectCreated&&objects&&owner&&objectKey){try{await objects.removeReplay(owner,[objectKey]);}catch{cleanupPending=true;}}
  if(cleanupPending)console.error('Synthetic replay probe cleanup is pending; inspect the private bucket before migration.');
  await pool?.end();
}
