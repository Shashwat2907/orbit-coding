import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile,realpath,stat,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {selfHostedBootstrapSql} from '../lib/server/self-hosted-bootstrap.ts';
import {inspectSelfHostedStorage,inspectPostgresStorage} from '../lib/server/postgres-readiness.ts';
import {PgTransactionalSql} from '../lib/server/postgres-connection.ts';
import {createMigrationArchive,readMigrationArchive} from '../scripts/migration-archive.mjs';
import {rehearseSelfHostedRestore} from '../scripts/rehearse-self-hosted-restore.mjs';
import {readD1Snapshot} from '../scripts/migration-d1.mjs';
import {destinationSnapshot,digest} from '../lib/server/migration-snapshot.ts';
import {recoveryInventory} from '../lib/server/recovery-inventory.ts';
import {migrationFixture,targetOwner,otherOwner,legacyOwner} from './fixtures/migration-storage.ts';

async function templates(){return {
 auth:await readFile(new URL('../lib/server/self-hosted-auth.sql',import.meta.url),'utf8'),
 workspace:await readFile(new URL('../lib/server/postgres-workspace.sql',import.meta.url),'utf8'),
};}
function runtime(db:PGlite){return new PgTransactionalSql({connect:async()=>({query:async(text,parameters)=>db.query(text,parameters),release(){}}),end:async()=>{}});}

test('fresh standalone schema uses our own identity and restricted roles without hosted compatibility roles',async()=>{
 const db=new PGlite(),{auth,workspace}=await templates();
 try{
  await db.exec(selfHostedBootstrapSql(auth,workspace));
  assert.equal((await db.query("select * from pg_namespace where nspname='auth'")).rows.length,0);
  assert.equal((await db.query("select * from pg_roles where rolname in ('anon','authenticated')")).rows.length,0);
  await db.query('insert into orbit_auth.users(id,name,email,email_verified,created_at,updated_at) values($1,$2,$3,true,now(),now())',[targetOwner,'Fixture','fixture@invalid.test']);
  await db.exec('set role orbit_app');
  const sql=runtime(db),permissions=await inspectSelfHostedStorage(sql);
  assert.equal(permissions.selfHostedIdentity,true);assert.equal(permissions.tables,8);
  await assert.rejects(db.query('select password from orbit_auth.accounts'));
  await assert.rejects(db.exec('create table orbit_runtime.bad(id int)'));
  await sql.transaction(async tx=>{
   await tx.query("select set_config('orbit.owner_id',$1,true)",[targetOwner]);
   await tx.query("insert into orbit_runtime.workspaces(owner,revision,metadata) values($1,1,'{}')",[targetOwner]);
  });
  await assert.rejects(sql.transaction(async tx=>{
   await tx.query("select set_config('orbit.owner_id',$1,true)",[otherOwner]);
   await tx.query("insert into orbit_runtime.workspaces(owner,revision,metadata) values($1,1,'{}')",[otherOwner]);
  }));
  assert.equal((await sql.transaction(tx=>tx.query('select * from orbit_runtime.workspaces'))).rows.length,0);
  await db.exec('reset role;set role orbit_auth_app');
  await assert.rejects(db.query('select * from orbit_runtime.workspaces'));
  await assert.rejects(db.exec('create table orbit_auth.bad(id int)'));
 }finally{await db.close();}
});

test('bootstrap refuses existing namespaces and template drift without replacing existing records',async()=>{
 const db=new PGlite(),{auth,workspace}=await templates();
 try{
  assert.throws(()=>selfHostedBootstrapSql(auth,workspace.replace('references auth.users(id)','references auth.other(id)')),/template/);
  await db.exec('create schema auth;create table auth.keep_this(id int);insert into auth.keep_this values(42)');
  await assert.rejects(db.exec(selfHostedBootstrapSql(auth,workspace)),/not a fresh/);
  await db.exec('rollback');
  assert.equal((await db.query<{id:number}>('select * from auth.keep_this')).rows[0].id,42);
  assert.equal((await db.query("select * from pg_roles where rolname='orbit_app'")).rows.length,0);
 }finally{await db.close();}
});

test('plain-Postgres readiness rejects PUBLIC exposure even when no browser roles exist',async()=>{
 const db=new PGlite(),{auth,workspace}=await templates();
 try{
  await db.exec(selfHostedBootstrapSql(auth,workspace));
  await db.exec('grant select on orbit_runtime.records to public;set role orbit_app');
  await assert.rejects(inspectPostgresStorage(runtime(db)),/permissions/);
  await db.exec('reset role;revoke select on orbit_runtime.records from public;grant usage on schema orbit_runtime to public;set role orbit_app');
  await assert.rejects(inspectPostgresStorage(runtime(db)),/permissions/);
 }finally{await db.close();}
});

test('self-hosted readiness rejects the old identity foreign key and auth grants to the learning role',async()=>{
 const db=new PGlite(),{auth,workspace}=await templates();
 try{
  await db.exec(selfHostedBootstrapSql(auth,workspace));
  await db.exec('create schema auth;create table auth.users(id uuid primary key);alter table orbit_runtime.workspaces drop constraint workspaces_owner_fkey;alter table orbit_runtime.workspaces add foreign key(owner) references auth.users(id);set role orbit_app');
  await assert.rejects(inspectSelfHostedStorage(runtime(db)),/ownership/);
  await db.exec('reset role;alter table orbit_runtime.workspaces drop constraint workspaces_owner_fkey;alter table orbit_runtime.workspaces add foreign key(owner) references orbit_auth.users(id);grant usage on schema orbit_auth to orbit_app;set role orbit_app');
  await assert.rejects(inspectSelfHostedStorage(runtime(db)),/authentication data/);
 }finally{await db.close();}
});

test('same-UUID restore preserves rows and private file bytes through actual disk/database restart and re-archive',async()=>{
 const f=await migrationFixture();
 try{
  const root=await realpath(f.directory),source=destinationSnapshot(readD1Snapshot(f.path),targetOwner);
  // Use a real encrypted fixture credential; never accept an undecryptable archive.
  const raw=crypto.getRandomValues(new Uint8Array(32)),iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['encrypt']);
  const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,Buffer.from('fixture-provider-key'));
  source.root.metadata._credentials={FIXTURE:Buffer.from(iv).toString('base64')+'.'+Buffer.from(encrypted).toString('base64')};
  const archiveRoot=join(root,'native-archive');
  await createMigrationArchive({directory:archiveRoot,readSnapshot:async()=>source,readObject:async(key:string)=>f.sourceValues.get(legacyOwner+key.slice(targetOwner.length))||null});
  const archive=await readMigrationArchive(archiveRoot),directory=join(root,'standalone-restore');
  const result=await rehearseSelfHostedRestore({archive,directory,credentialKey:Buffer.from(raw).toString('base64')});
  assert.equal(result.records,15);assert.equal(result.objects,2);assert.equal(result.objectBytesVerified,true);
  assert.equal(result.databaseRestartVerified,true);assert.equal(result.syntheticAuthSessionOnRestartVerified,true);
  assert.equal(result.ownerIdPreserved,true);assert.equal(result.realIdentityVerified,false);assert.equal(result.readyForCutover,false);
  const recovered=await readMigrationArchive(join(directory,'recovered-archive'));
  assert.equal(recovered.snapshot.owner,targetOwner);
  assert.equal(recovered.snapshot.root.metadata.privateText,'My private history');
  assert.deepEqual(recovered.snapshot.root.metadata._credentials,source.root.metadata._credentials);
  assert.equal(recovered.snapshot.records.find(row=>row.kind==='problems')!.data.notes,'My private notes');
  assert.equal((await stat(join(directory,'receipt.json'))).mode&0o777,0o600);
  for(const secret of ['fixture-provider-key',targetOwner,'My private notes'])assert(!JSON.stringify(result).includes(secret));
  await assert.rejects(rehearseSelfHostedRestore({archive,directory:join(root,'wrong-key'),credentialKey:Buffer.alloc(32).toString('base64')}),/decrypt/);
  await assert.rejects(stat(join(root,'wrong-key')));
  await assert.rejects(rehearseSelfHostedRestore({archive,directory,credentialKey:Buffer.from(raw).toString('base64')}));
  const object=archive.manifest.objects[0];await writeFile(join(archiveRoot,'objects',object.sha256),'tampered');
  await assert.rejects(readMigrationArchive(archiveRoot));
 }finally{await f.close();}
});

test('recovery inventory distinguishes matching bytes, absent files, changed hashes and unknown current code hashes',async()=>{
 const f=await migrationFixture();
 try{
  const source=destinationSnapshot(readD1Snapshot(f.path),targetOwner);
  const codeKey=targetOwner+f.sourceKey.slice(legacyOwner.length),eventKey=source.events[0].objectKey;
  const archive={archiveSha256:'a'.repeat(64),snapshot:{owner:targetOwner},manifest:{objects:[
   {sourceKey:codeKey,sha256:digest(f.sourceValues.get(f.sourceKey)!),bytes:10,contentType:'text/plain' as const},
   {sourceKey:eventKey,sha256:source.events[0].contentHash,bytes:10,contentType:'application/json' as const},
  ]}};
  const inventory=recoveryInventory(source,[archive]);
  assert.equal(inventory.verifiedFromArchive,1);assert.equal(inventory.currentHashUnknown,1);
  assert.equal(inventory.allReferencedBytesRecovered,false);
  assert.equal(recoveryInventory(source,[]).missingFromArchives,2);
  const changed=structuredClone(archive);changed.manifest.objects[1].sha256='0'.repeat(64);
  assert.equal(recoveryInventory(source,[changed]).hashMismatches,1);
  await assert.rejects(async()=>recoveryInventory(source,[{...archive,snapshot:{owner:otherOwner}}]),/another account/);
  // An older conflicting candidate cannot hide a later exact hash match.
  assert.equal(recoveryInventory(source,[changed,archive]).verifiedFromArchive,1);
 }finally{await f.close();}
});
