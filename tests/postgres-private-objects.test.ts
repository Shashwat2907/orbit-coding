import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import {PostgresPrivateObjects} from '../lib/server/postgres-private-objects.ts';
import {PostgresWorkspaceRepository,ownedTransaction,type TransactionalSql} from '../lib/server/postgres-repository.ts';
import {privateObjectsFromEnvironment} from '../lib/server/private-objects.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {PostgresStorageServices} from '../lib/server/postgres-storage.ts';
import {PostgresReplayRepository} from '../lib/server/postgres-replay.ts';
import {readPostgresSnapshot} from '../lib/server/postgres-migration.ts';
import {selfHostedBootstrapSql} from '../lib/server/self-hosted-bootstrap.ts';
import {editBetween,replayFrames} from '../shared/replay.mjs';

const alice='00000000-0000-4000-8000-000000000001',bob='00000000-0000-4000-8000-000000000002';
const schemas=await Promise.all(['postgres-workspace.sql','postgres-private-objects.sql'].map(name=>readFile(new URL('../lib/server/'+name,import.meta.url),'utf8')));
async function setup(directory?:string){
 const db=new PGlite(directory);
 await db.exec('CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE orbit_app;CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);');
 for(const sql of schemas)await db.exec(sql);
 await db.query('INSERT INTO auth.users VALUES($1),($2)',[alice,bob]);
 await db.exec(`GRANT USAGE ON SCHEMA orbit_runtime TO orbit_app;GRANT SELECT,INSERT,UPDATE,DELETE ON orbit_runtime.workspaces,orbit_runtime.records TO orbit_app;SET ROLE orbit_app;`);
 const sql=db as unknown as TransactionalSql,repository=new PostgresWorkspaceRepository(sql),objects=new PostgresPrivateObjects(sql);
 await repository.initialize(alice,initialWorkspace());await repository.initialize(bob,initialWorkspace());
 return {db,sql,repository,objects};
}
test('private database files are immutable, owner scoped and reject invalid input before SQL',async()=>{
 const f=await setup();try{
  await f.objects.verifyConfiguration();
  assert.throws(()=>privateObjectsFromEnvironment({ORBIT_OBJECT_STORAGE:'postgres'}),/restricted database/);
  const objects=privateObjectsFromEnvironment({ORBIT_OBJECT_STORAGE:'postgres'},f.sql),key=alice+'/attempts/one.txt',bytes=Buffer.from('int x = 1;');
  await objects.putImmutable(alice,key,bytes,'text/plain');await objects.putImmutable(alice,key,bytes,'text/plain');
  assert.deepEqual(await objects.get(alice,key),new Uint8Array(bytes));
  await assert.rejects(objects.putImmutable(alice,key,Buffer.from('changed'),'text/plain'),/not overwritten/);
  assert.deepEqual(await objects.get(alice,key),new Uint8Array(bytes));
  await assert.rejects(objects.get(bob,key));assert.equal(await objects.get(bob,bob+'/attempts/one.txt'),null);
  for(const invalid of [alice+'/attempts/../private',alice+'/attempts//one',alice+'/other/a'])await assert.rejects(objects.get(alice,invalid));
  await assert.rejects(objects.putImmutable(alice,alice+'/attempts/huge',new Uint8Array(5000001),'text/plain'));
  await assert.rejects(objects.putImmutable(alice,alice+'/attempts/html',new Uint8Array(),'text/html'));
 }finally{await f.db.close();}
});
test('bounded private object batches verify real bytes and roll back on immutable conflicts',async()=>{
 const f=await setup();try{
  const a={key:alice+'/attempts/batch-a.txt',bytes:Buffer.from('first'),contentType:'text/plain'},b={key:alice+'/replay/batch-b.json',bytes:Buffer.from('{}'),contentType:'application/json'};
  await f.objects.putImmutableBatch(alice,[a,b]);await f.objects.putImmutableBatch(alice,[a,b]);
  assert.equal(new TextDecoder().decode((await f.objects.get(alice,a.key))!),'first');
  const fresh={...a,key:alice+'/attempts/fresh.txt'};
  await assert.rejects(f.objects.putImmutableBatch(alice,[fresh,{...a,bytes:Buffer.from('different')}]),/verification/);
  assert.equal(await f.objects.get(alice,fresh.key),null);
  await assert.rejects(f.objects.putImmutableBatch(bob,[a]),/denied/);
  await assert.rejects(f.objects.putImmutableBatch(alice,[a,a]),/batch/);
  await assert.rejects(f.objects.verifyImmutableBatch(alice,[{key:b.key,sha256:'0'.repeat(64),bytes:2}]),/verification/);
 }finally{await f.db.close();}
});

test('thirty replay events use bounded database transactions and preserve time, retry and reconstruction',async()=>{
 const f=await setup();try{
  await f.db.exec('RESET ROLE;GRANT SELECT,INSERT,UPDATE,DELETE ON orbit_runtime.editor_events,orbit_runtime.editing_activity,orbit_runtime.deleted_editor_episodes,orbit_runtime.replay_deletions TO orbit_app;SET ROLE orbit_app;');
  let transactions=0;
  const counted:TransactionalSql={transaction:run=>{transactions++;return f.sql.transaction(run);}};
  const objects=new PostgresPrivateObjects(counted),replay=new PostgresReplayRepository(counted,objects),now=Date.now(),episode=crypto.randomUUID(),device=crypto.randomUUID();
  const events=Array.from({length:30},(_,sequence)=>({eventId:crypto.randomUUID(),deviceId:device,episodeId:episode,sequence,provider:'leetcode',problemUrl:'https://leetcode.com/problems/two-sum/',title:'Two Sum',language:'cpp',occurredAt:new Date(now-60000+sequence*1000).toISOString(),activeMs:1000,engagedMs:1000,kind:'checkpoint',payload:{code:'// frame '+sequence}}));
  const result=await replay.capture(alice,events,now);assert.equal(result.acknowledged.length,30);assert.equal(transactions,5);
  const day=new Date(now-60000+19800000).toISOString().slice(0,10);assert.equal((await replay.activity(alice,day)).seconds,30);
  const before=transactions;await replay.capture(alice,events,now);assert.equal(transactions-before,2);assert.equal((await replay.activity(alice,day)).seconds,30);
  assert.equal((await replay.replay(alice,events[0].problemUrl,episode,0,now)).events.length,30);
  const key=await ownedTransaction(counted,alice,async tx=>(await tx.query<{object_key:string}>('SELECT object_key FROM orbit_runtime.editor_events WHERE owner=$1 AND id=$2',[alice,events[0].eventId])).rows[0].object_key);
  await objects.removeReplay(alice,[key]);assert.equal(await objects.get(alice,key),null);
  await replay.capture(alice,events,now);assert(await objects.get(alice,key));assert.equal((await replay.activity(alice,day)).seconds,30);
  assert.equal((await replay.replay(alice,events[0].problemUrl,episode,0,now)).events.length,30);
 }finally{await f.db.close();}
});

test('database enforces forced owner isolation, immutable grants and actual content hashes',async()=>{
 const f=await setup();try{
  const key=alice+'/attempts/a.txt';await f.objects.putImmutable(alice,key,Buffer.from('hello'),'text/plain');
  await ownedTransaction(f.sql,bob,async tx=>assert.equal((await tx.query('SELECT object_key FROM orbit_runtime.private_objects')).rows.length,0));
  await assert.rejects(ownedTransaction(f.sql,bob,tx=>tx.query("INSERT INTO orbit_runtime.private_objects(owner,object_key,sha256,content_type,bytes) SELECT $1,$2,encode(sha256('x'::bytea),'hex'),'text/plain','x'::bytea",[alice,key+'2'])));
  await assert.rejects(ownedTransaction(f.sql,alice,tx=>tx.query("UPDATE orbit_runtime.private_objects SET bytes='x' WHERE owner=$1",[alice])));
  await assert.rejects(ownedTransaction(f.sql,alice,tx=>tx.query("INSERT INTO orbit_runtime.private_objects(owner,object_key,sha256,content_type,bytes) VALUES($1,$2,$3,'text/plain','x')",[alice,key+'2','0'.repeat(64)])));
  await f.db.exec('RESET ROLE;GRANT SELECT ON orbit_runtime.private_objects TO anon;SET ROLE orbit_app;');
  await assert.rejects(f.objects.verifyConfiguration(),/permissions/);
 }finally{await f.db.close();}
});
test('replay cleanup validates the entire batch and preserves submitted snapshots',async()=>{
 const f=await setup();try{
  const a=alice+'/replay/a.json',b=alice+'/attempts/b.txt';
  for(const key of [a,b])await f.objects.putImmutable(alice,key,Buffer.from('{}'),'application/json');
  await assert.rejects(f.objects.removeReplay(alice,[a,b]));assert(await f.objects.get(alice,a));
  await f.objects.removeReplay(bob,[bob+'/replay/a.json']);assert(await f.objects.get(alice,a));
  await f.objects.removeReplay(alice,[a]);assert.equal(await f.objects.get(alice,a),null);assert(await f.objects.get(alice,b));
 }finally{await f.db.close();}
});
test('real replay reconstruction and submitted source work without any storage API',async()=>{
 const f=await setup();try{
  await f.db.exec('RESET ROLE;GRANT SELECT,INSERT,UPDATE,DELETE ON orbit_runtime.editor_events,orbit_runtime.editing_activity,orbit_runtime.deleted_editor_episodes,orbit_runtime.replay_deletions TO orbit_app;SET ROLE orbit_app;');
  const storage=new PostgresStorageServices(f.sql,f.objects),source='int x = 1;',changed='int x = 2;';
  const key=await storage.snapshot(alice,'submission',source);assert.equal(await storage.readCode(alice,key),source);
  const replay=new PostgresReplayRepository(f.sql,f.objects),now=Date.now(),episode=crypto.randomUUID(),device=crypto.randomUUID(),url='https://leetcode.com/problems/two-sum/';
  const event=(sequence:number)=>({eventId:crypto.randomUUID(),deviceId:device,episodeId:episode,sequence,provider:'leetcode',problemUrl:url,title:'Two Sum',language:'cpp',occurredAt:new Date(now-10000+sequence*2000).toISOString(),activeMs:1000,engagedMs:2000,kind:'checkpoint',payload:{code:source}});
  const first=event(0),second={...event(1),kind:'edit',payload:editBetween(source,changed,0)};
  await replay.capture(alice,[first,second],now);await replay.capture(alice,[first,second],now);
  const recording=await replay.replay(alice,url,episode,0,now);
  const frames=replayFrames(recording.events);assert.equal(frames.at(-1)?.code,changed);assert.equal(recording.events.length,2);
  await replay.deleteEpisode(alice,episode,false);assert.equal((await replay.replay(alice,url,episode,0,now)).events.length,0);
  assert.equal(await storage.readCode(alice,key),source);
 }finally{await f.db.close();}
});
test('private database object bytes survive an actual database restart',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'orbit-blob-restart-'));let db:PGlite|undefined;
 try{
  const f=await setup(directory);db=f.db;const key=alice+'/attempts/restart.txt';await f.objects.putImmutable(alice,key,Buffer.from('persisted'),'text/plain');await db.close();db=undefined;
  db=new PGlite(directory);await db.exec('SET ROLE orbit_app');
  assert.equal(new TextDecoder().decode((await new PostgresPrivateObjects(db as unknown as TransactionalSql).get(alice,key))!),'persisted');
 }finally{await db?.close();await rm(directory,{recursive:true,force:true});}
});
test('metadata recovery recognizes only the exact optional blob schema and keeps raw bytes in object transport',async()=>{
 const f=await setup();try{
  await f.db.exec('RESET ROLE;GRANT SELECT ON ALL TABLES IN SCHEMA orbit_runtime TO orbit_app;SET ROLE orbit_app;');
  const snapshot=await readPostgresSnapshot(f.sql,alice);assert(snapshot);assert.equal(snapshot.owner,alice);
  await f.db.exec('RESET ROLE;ALTER TABLE orbit_runtime.private_objects ADD COLUMN unexpected text;SET ROLE orbit_app;');
  await assert.rejects(readPostgresSnapshot(f.sql,alice),/Unrecognized independent archive schema/);
 }finally{await f.db.close();}
});
test('the same private-file schema installs without Supabase roles on a fresh self-hosted target',async()=>{
 const db=new PGlite();try{
  const auth=await readFile(new URL('../lib/server/self-hosted-auth.sql',import.meta.url),'utf8');
  await db.exec(selfHostedBootstrapSql(auth,schemas[0],schemas[1]));await db.exec('SET ROLE orbit_app');
  await new PostgresPrivateObjects(db as unknown as TransactionalSql).verifyConfiguration();
 }finally{await db.close();}
});
