import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chmod,readFile,writeFile,stat,symlink} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {createMigrationArchive,readMigrationArchive} from '../scripts/migration-archive.mjs';
import {readD1Snapshot} from '../scripts/migration-d1.mjs';
import {canonical,destinationSnapshot,evidenceDigest} from '../lib/server/migration-snapshot.ts';
import {importMigrationArchive,readPostgresSnapshot,verifyMigrationArchive,importRecoveryBundle,verifyRecoveryBundle} from '../lib/server/postgres-migration.ts';
import {PostgresWorkspaceRepository,ownedTransaction} from '../lib/server/postgres-repository.ts';
import {PostgresReplayRepository} from '../lib/server/postgres-replay.ts';
import {PostgresPrivateObjects} from '../lib/server/postgres-private-objects.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {verifyMigrationCredentials} from '../lib/server/migration-credentials.ts';
import {migrationFixture,targetOwner,otherOwner,legacyOwner} from './fixtures/migration-storage.ts';
async function archived(f:Awaited<ReturnType<typeof migrationFixture>>,name='archive') {
  const directory=join(f.directory,name),summary=await createMigrationArchive({directory,readSnapshot:()=>readD1Snapshot(f.path),readObject:async(key:string)=>f.sourceValues.get(key)||null});
  return {directory,summary,archive:await readMigrationArchive(directory)};
}

test('full private archive imports all 15 collections, replay, versions, sealed metadata and edits without source writes',async()=>{
  const f=await migrationFixture();try {
    const before=await readFile(f.path),source=readD1Snapshot(f.path),{summary,archive,directory}=await archived(f);
    assert.equal(summary.records,15);assert.equal(summary.objects,2);assert.equal(summary.readyForCutover,false);
    assert.equal((await stat(directory)).mode&0o777,0o700);assert.equal((await stat(join(directory,'snapshot.json'))).mode&0o777,0o600);
    const repo=new PostgresWorkspaceRepository(f.sql);await repo.initialize(otherOwner,initialWorkspace());
    const other=await readPostgresSnapshot(f.sql,otherOwner);
    const result=await importMigrationArchive({db:f.sql,objects:f.objects,archive,targetOwner});
    assert.equal(result.result,'imported');assert.equal(result.discardedLeases,1);assert.equal(result.ownerMappingVerified,false);
    const current=(await readPostgresSnapshot(f.sql,targetOwner))!;assert.equal(canonical(current),canonical(destinationSnapshot(source,targetOwner)));
    assert.equal(current.records.find(row=>row.kind==='problems')!.version,4);assert.equal(current.activity[0].version,7);
    assert.deepEqual(current.root.metadata._credentials,{CODEFORCES_API_SECRET:'sealed-other-fixture'});
    assert.deepEqual(archive.snapshot.root.metadata._credentials,current.root.metadata._credentials);
    assert.equal((source.root.metadata._credentials as Record<string,unknown>).GEMINI_API_KEY,'sealed-private-fixture');
    assert.deepEqual(current.root.metadata._extensionDevices,source.root.metadata._extensionDevices);
    assert.equal(current.records.find(row=>row.kind==='problems')!.data.notes,'My private notes');
    assert.equal(canonical(await readPostgresSnapshot(f.sql,otherOwner)),canonical(other));
    assert.deepEqual(await readFile(f.path),before);
    assert.equal((await importMigrationArchive({db:f.sql,objects:f.objects,archive,targetOwner})).result,'already-identical');
    await assert.rejects(verifyMigrationArchive({db:f.sql,objects:f.objects,archive:{...archive,manifest:{objects:[]}},targetOwner}),/manifest/);
    const report=JSON.stringify(result);for(const secret of [legacyOwner,'sealed-private-fixture','My private notes','code.txt'])assert(!report.includes(secret));
  }finally{await f.close();}
});

test('fresh database-backed restore respects the file foreign key and verifies a retry',async()=>{
  const f=await migrationFixture();try{
    await f.db.exec('RESET ROLE;CREATE ROLE orbit_app');
    await f.db.exec(await readFile(new URL('../lib/server/postgres-private-objects.sql',import.meta.url),'utf8'));
    await f.db.exec('GRANT SELECT,INSERT,DELETE ON orbit_runtime.private_objects TO orbit_test;SET ROLE orbit_test');
    const {archive}=await archived(f),objects=new PostgresPrivateObjects(f.sql);
    const result=await importMigrationArchive({db:f.sql,objects,archive,targetOwner});
    assert.equal(result.recordsVerified,true);assert.equal(result.objectBytesVerified,true);assert.equal(result.objects,2);
    assert.equal((await importMigrationArchive({db:f.sql,objects,archive,targetOwner})).result,'already-identical');
  }finally{await f.close();}
});

test('explicit recovery retains all source records and references while listing unavailable files',async()=>{
  const f=await migrationFixture();try {
    const {archive}=await archived(f),missing=archive.manifest.objects[0].sourceKey;
    const partial={...archive,manifest:{objects:archive.manifest.objects.filter((row:{sourceKey:string})=>row.sourceKey!==missing)}};
    await assert.rejects(importMigrationArchive({db:f.sql,objects:f.objects,archive:partial,targetOwner}),/manifest/);
    for(const unavailable of [[],[missing,missing],[missing,'forged/key'],archive.manifest.objects.map((row:{sourceKey:string})=>row.sourceKey)]){
      await assert.rejects(importRecoveryBundle({db:f.sql,objects:f.objects,archive:partial,targetOwner,unavailable}),/manifest/);
    }
    assert.equal(f.uploadCount(),0);
    const result=await importRecoveryBundle({db:f.sql,objects:f.objects,archive:partial,targetOwner,unavailable:[missing]});
    assert.equal(result.unavailableObjects,1);assert.equal(result.completeObjectRecovery,false);assert.equal(result.recordsVerified,true);
    assert.equal(canonical(await readPostgresSnapshot(f.sql,targetOwner)),canonical(destinationSnapshot(archive.snapshot,targetOwner)));
    await verifyRecoveryBundle({db:f.sql,objects:f.objects,archive:partial,targetOwner,unavailable:[missing]});
    await assert.rejects(verifyMigrationArchive({db:f.sql,objects:f.objects,archive:partial,targetOwner}),/manifest/);
  }finally{await f.close();}
});

test('archive rejects missing files, wrong replay bytes and changing activity even when the root revision stays unchanged',async()=>{
  const f=await migrationFixture();try {
    const original=f.sourceValues.get(f.eventKey)!;f.sourceValues.delete(f.eventKey);
    await assert.rejects(archived(f,'missing'));f.sourceValues.set(f.eventKey,Buffer.from('tampered'));
    await assert.rejects(archived(f,'hash'));f.sourceValues.set(f.eventKey,original);
    let reads=0;
    await assert.rejects(createMigrationArchive({directory:join(f.directory,'changed'),readSnapshot:()=>{
      if(++reads===2)f.sqlite.exec('UPDATE editing_activity SET seconds=4,version=version+1');return readD1Snapshot(f.path);
    },readObject:async(key:string)=>f.sourceValues.get(key)||null}));
    assert.equal(readD1Snapshot(f.path).root.revision,8);
    await assert.rejects(readMigrationArchive(join(f.directory,'changed')));
  }finally{await f.close();}
});

test('mutable legacy code changed during export invalidates the entire archive',async()=>{
  const f=await migrationFixture();try {
    let reads=0;
    await assert.rejects(createMigrationArchive({directory:join(f.directory,'code-changed'),readSnapshot:()=>readD1Snapshot(f.path),readObject:async(key:string)=>{
      if(key===f.sourceKey&&++reads===2)return Buffer.from('new code after first copy');return f.sourceValues.get(key)||null;
    }}));
    await assert.rejects(readMigrationArchive(join(f.directory,'code-changed')));
  }finally{await f.close();}
});

test('tampering, permissive file modes, symlinks and unhandled columns fail before destination writes',async()=>{
  const f=await migrationFixture();try {
    const {archive,directory}=await archived(f),path=join(directory,'snapshot.json'),bytes=await readFile(path);
    await writeFile(path,'{}');await assert.rejects(readMigrationArchive(directory));await writeFile(path,bytes);
    await chmod(path,0o644);await assert.rejects(readMigrationArchive(directory));await chmod(path,0o600);
    const key=archive.manifest.objects[0].sourceKey;await symlink(path,join(directory,'objects','unexpected'));
    await assert.rejects(readMigrationArchive(directory));
    const damaged={...archive,readObject:async(k:string)=>k===key?Buffer.from('different'):archive.readObject(k)};
    await assert.rejects(importMigrationArchive({db:f.sql,objects:f.objects,archive:damaged,targetOwner}));assert.equal(f.uploadCount(),0);
    f.sqlite.exec('ALTER TABLE problems ADD COLUMN future_private_data text');assert.throws(()=>readD1Snapshot(f.path));
    assert.equal(await readPostgresSnapshot(f.sql,targetOwner),null);
  }finally{await f.close();}
});

test('interrupted object copy is retryable; SQL constraint failure leaves no partial owner or metadata',async()=>{
  const f=await migrationFixture();try {
    const {archive}=await archived(f);f.interrupt();
    await assert.rejects(importMigrationArchive({db:f.sql,objects:f.objects,archive,targetOwner}));
    assert.equal(await readPostgresSnapshot(f.sql,targetOwner),null);assert.equal(f.values.size,1);
    f.resume();const bad=structuredClone(archive.snapshot),attempt=bad.records.find(row=>row.kind==='attempts')!;
    bad.records.push({...attempt,id:'duplicate',position:3});
    await assert.rejects(importMigrationArchive({db:f.sql,objects:f.objects,archive:{...archive,snapshot:bad},targetOwner}));
    assert.equal(await readPostgresSnapshot(f.sql,targetOwner),null);
    assert.equal((await importMigrationArchive({db:f.sql,objects:f.objects,archive,targetOwner})).result,'imported');
  }finally{await f.close();}
});

test('existing newer progress and active workers block reimport rather than overwriting records or copying files',async()=>{
  const f=await migrationFixture();try {
    const {archive}=await archived(f);await importMigrationArchive({db:f.sql,objects:f.objects,archive,targetOwner});const count=f.uploadCount();
    await ownedTransaction(f.sql,targetOwner,tx=>tx.query('INSERT INTO orbit_runtime.sync_leases(owner,token,expires_at) VALUES($1,$2,now())',[targetOwner,randomUUID()]));
    await assert.rejects(importMigrationArchive({db:f.sql,objects:f.objects,archive,targetOwner}));assert.equal(f.uploadCount(),count);
    await ownedTransaction(f.sql,targetOwner,tx=>tx.query('DELETE FROM orbit_runtime.sync_leases WHERE owner=$1',[targetOwner]));
    const repo=new PostgresWorkspaceRepository(f.sql),s=(await repo.load(targetOwner))!;s.chatTitles={'chat:new':'New progress'};
    assert(await repo.commit(targetOwner,s,8));
    await assert.rejects(importMigrationArchive({db:f.sql,objects:f.objects,archive,targetOwner}));assert.equal(f.uploadCount(),count);
    assert.equal((await repo.load(targetOwner))!.chatTitles!['chat:new'],'New progress');
  }finally{await f.close();}
});

test('unknown independent columns stop an archive before any existing data can be omitted',async()=>{
  const f=await migrationFixture();try {
    const {archive}=await archived(f);await importMigrationArchive({db:f.sql,objects:f.objects,archive,targetOwner});
    await f.db.exec('RESET ROLE;ALTER TABLE orbit_runtime.records ADD COLUMN future_private_data text;SET ROLE orbit_test');
    await assert.rejects(readPostgresSnapshot(f.sql,targetOwner),/Unrecognized independent archive schema/);
  }finally{await f.close();}
});

test('credential verification checks the original AES key without returning plaintext or secret names',async()=>{
  const f=await migrationFixture();try {
    const s=readD1Snapshot(f.path),raw=crypto.getRandomValues(new Uint8Array(32)),iv=crypto.getRandomValues(new Uint8Array(12));
    const key=await crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['encrypt']);
    const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,Buffer.from('private-api-key'));
    s.root.metadata._credentials={PRIVATE_FIXTURE:Buffer.from(iv).toString('base64')+'.'+Buffer.from(encrypted).toString('base64')};
    const result=await verifyMigrationCredentials(s,Buffer.from(raw).toString('base64'));
    assert.deepEqual(result,{sealedCredentials:1,decryptionVerified:true});assert(!JSON.stringify(result).includes('private-api-key'));
    await assert.rejects(verifyMigrationCredentials(s,Buffer.alloc(32).toString('base64')));
    await assert.rejects(verifyMigrationCredentials(s,undefined));
  }finally{await f.close();}
});

test('post-switch recovery archive retains new chats, attempt/code, editorial edits, replay/activity, deletion tombstones and status',async()=>{
  const f=await migrationFixture();try {
    const {archive}=await archived(f);await importMigrationArchive({db:f.sql,objects:f.objects,archive,targetOwner});
    const repo=new PostgresWorkspaceRepository(f.sql),s=(await repo.load(targetOwner))!,newKey=targetOwner+'/attempts/new.txt',code=Buffer.from('int answer(){return 42;}');
    await f.objects.putImmutable(targetOwner,newKey,code,'text/plain');
    s.attempts.push({id:'new-attempt',provider:'leetcode',providerId:'888',problemUrl:f.event.problemUrl,title:'Two Sum',timestamp:'2026-10-15T10:00:00Z',language:'cpp',verdict:'Accepted',assistance:'Unknown',codeKey:newKey});
    s.messages.push({id:'new-chat',role:'user',text:'Keep this after rollback.',timestamp:'2026-10-15T10:00:00Z',conversationId:'chat:new',intent:'discuss',evidenceIds:[]});
    s.problems[0].notes='New notes after switch';s.problems[0].editorialEdits={'new-attempt':{text:'New personal edition',version:1,updatedAt:'2026-10-15T10:00:00Z'}};
    assert(await repo.commit(targetOwner,s,8));
    const replay=new PostgresReplayRepository(f.sql,f.objects),now=Date.parse('2026-10-15T10:00:00Z');
    await replay.capture(targetOwner,[{...f.event,eventId:randomUUID(),episodeId:randomUUID(),occurredAt:new Date(now).toISOString()}],now);
    await ownedTransaction(f.sql,targetOwner,async tx=>{
      await tx.query('INSERT INTO orbit_runtime.deleted_editor_episodes(owner,episode_id,deleted_at) VALUES($1,$2,$3)',[targetOwner,randomUUID(),'2026-10-15T10:00:00.123456Z']);
      await tx.query('INSERT INTO orbit_runtime.replay_deletions(owner,object_key) VALUES($1,$2)',[targetOwner,targetOwner+'/replay/deleted.json']);
      await tx.query("INSERT INTO orbit_runtime.runtime_values(owner,name,data) VALUES($1,'worker-status',$2::jsonb)",[targetOwner,JSON.stringify({nextRunAt:'2026-10-15T10:01:00Z',state:'idle'})]);
    });
    const recoveryDirectory=join(f.directory,'recovery');
    await createMigrationArchive({directory:recoveryDirectory,readSnapshot:()=>readPostgresSnapshot(f.sql,targetOwner),readObject:(key:string)=>f.objects.get(targetOwner,key)});
    const recovery=await readMigrationArchive(recoveryDirectory),expected=destinationSnapshot(recovery.snapshot,otherOwner);
    const result=await importMigrationArchive({db:f.sql,objects:f.objects,archive:recovery,targetOwner:otherOwner});assert.equal(result.result,'imported');
    const restored=(await readPostgresSnapshot(f.sql,otherOwner))!;assert.equal(canonical(restored),canonical(expected));
    assert.equal(restored.events.length,2);assert.equal(restored.deletedEpisodes[0].deletedAt,'2026-10-15T10:00:00.123456Z');
    assert.equal((await repo.load(otherOwner))!.attempts.at(-1)!.codeKey,otherOwner+'/attempts/new.txt');
    assert.equal((await repo.load(otherOwner))!.messages.at(-1)!.text,'Keep this after rollback.');
    assert.equal((await repo.load(otherOwner))!.problems[0].editorialEdits!['new-attempt'].text,'New personal edition');
    assert.equal(evidenceDigest(restored),evidenceDigest(expected));
    f.values.set(otherOwner+'/attempts/new.txt',Buffer.from('corrupt'));await assert.rejects(verifyMigrationArchive({db:f.sql,objects:f.objects,archive:recovery,targetOwner:otherOwner}));
  }finally{await f.close();}
});

test('older imports and the credential scrub retain progress and other account credentials',async()=>{
 const f=await migrationFixture();try{
  const {archive}=await archived(f),legacy=readD1Snapshot(f.path);
  await importMigrationArchive({db:f.sql,objects:f.objects,archive:{...archive,snapshot:legacy},targetOwner});
  const repository=new PostgresWorkspaceRepository(f.sql),before=(await repository.load(targetOwner))!;
  assert.deepEqual(before._credentials,{CODEFORCES_API_SECRET:'sealed-other-fixture'});
  await ownedTransaction(f.sql,targetOwner,async tx=>{
   await tx.query(`UPDATE orbit_runtime.workspaces SET metadata=jsonb_set(metadata,'{_credentials,GEMINI_API_KEY}',to_jsonb('legacy-key'::text)) WHERE owner=$1`,[targetOwner]);
   await tx.query(`INSERT INTO orbit_runtime.runtime_values(owner,name,data) VALUES ($1,'speech-model','{"fingerprint":"retired"}'),($1,'last-sync','{"status":"retained"}')`,[targetOwner]);
  });
  assert.deepEqual((await readPostgresSnapshot(f.sql,targetOwner))?.root.metadata._credentials,before._credentials);
  const migration=await readFile('supabase/migrations/20261214000000_remove_saved_gemini_credentials.sql','utf8');
  await f.db.exec('RESET ROLE; BEGIN;'+migration+'COMMIT; SET ROLE orbit_test;');
  const after=(await repository.load(targetOwner))!;
  assert.deepEqual(after._credentials,before._credentials);assert.equal(after.revision,before.revision+1);
  assert.deepEqual(after.messages,before.messages);assert.deepEqual(after.problems,before.problems);
  const names=await ownedTransaction(f.sql,targetOwner,tx=>tx.query(`SELECT name FROM orbit_runtime.runtime_values WHERE owner=$1`,[targetOwner]));
  assert.deepEqual(names.rows,[{name:'last-sync'}]);
  await f.db.exec('RESET ROLE; BEGIN;'+migration+'COMMIT; SET ROLE orbit_test;');
  assert.equal(await repository.readRevision(targetOwner),after.revision);
 }finally{await f.close();}
});
