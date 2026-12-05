import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile,chmod,symlink} from 'node:fs/promises';
import {join} from 'node:path';
import {createMigrationArchive,readMigrationArchive} from '../scripts/migration-archive.mjs';
import {readRecoveryBundle} from '../scripts/recovery-bundle.mjs';
import {readD1Snapshot} from '../scripts/migration-d1.mjs';
import {canonical,digest,evidenceDigest} from '../lib/server/migration-snapshot.ts';
import {migrationFixture} from './fixtures/migration-storage.ts';

async function fixture(){
 const f=await migrationFixture(),full=join(f.directory,'full'),partial=join(f.directory,'partial');
 await createMigrationArchive({directory:full,readSnapshot:()=>readD1Snapshot(f.path),readObject:async(key:string)=>f.sourceValues.get(key)||null});
 const archive=await readMigrationArchive(full),snapshot=archive.snapshot,objects=archive.manifest.objects.slice(0,1),missing=archive.manifest.objects.slice(1).map((row:{sourceKey:string})=>row.sourceKey);
 await mkdir(partial,{mode:0o700});await mkdir(join(partial,'objects'),{mode:0o700});
 const raw=Buffer.from(canonical(snapshot)+'\n');await writeFile(join(partial,'snapshot.json'),raw,{mode:0o600});
 for(const row of objects)await writeFile(join(partial,'objects',row.sha256),await archive.readObject(row.sourceKey),{mode:0o600});
 const manifest={format:'orbit-recovery-bundle',version:1,owner:snapshot.owner,snapshotSha256:digest(raw),sourceDigest:evidenceDigest(snapshot),objects,missingKeys:missing,complete:false};
 const save=(value:unknown)=>writeFile(join(partial,'recovery.json'),JSON.stringify(value),{mode:0o600});await save(manifest);
 return {...f,full,partial,manifest,save};
}

test('the rehearsal validates complete archives and explicitly disclosed partial-file recovery before restoring anything',async()=>{
 const f=await fixture();
 try{
  const full=await readRecoveryBundle(f.full);assert.equal(full.unavailable.length,0);assert.equal(full.manifest.objects.length,2);
  const partial=await readRecoveryBundle(f.partial);assert.deepEqual(partial.unavailable,f.manifest.missingKeys);assert.equal(partial.manifest.objects.length,1);
  const row=f.manifest.objects[0];assert.equal(digest(await partial.readObject(row.sourceKey)),row.sha256);
  await assert.rejects(partial.readObject(partial.unavailable[0]));
 }finally{await f.close();}
});

test('partial recovery rejects false completeness, missing/duplicate references, corruption and unsafe private files',async()=>{
 const f=await fixture();
 try{
  const m=f.manifest;
  for(const value of [{...m,complete:true},{...m,missingKeys:[]},{...m,missingKeys:[m.objects[0].sourceKey]},
   {...m,objects:[...m.objects,...m.objects],missingKeys:[]},{...m,sourceDigest:'0'.repeat(64)},
   {...m,objects:[{...m.objects[0],sha256:'../../outside'}]}]){
   await f.save(value);await assert.rejects(readRecoveryBundle(f.partial));
  }
  await f.save(m);
  const path=join(f.partial,'objects',m.objects[0].sha256),bytes=await readFile(path);
  await writeFile(path,'corrupted');await assert.rejects(readRecoveryBundle(f.partial));await writeFile(path,bytes);
  await chmod(path,0o644);await assert.rejects(readRecoveryBundle(f.partial));await chmod(path,0o600);
  const link=join(f.directory,'symlink-bundle');await symlink(f.partial,link);await assert.rejects(readRecoveryBundle(link));
 }finally{await f.close();}
});
