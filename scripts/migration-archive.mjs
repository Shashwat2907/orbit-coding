import {constants} from 'node:fs';
import {mkdir,open,lstat,readdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {canonical,digest,evidenceDigest,referencedObjects,validateSnapshot,snapshotCounts,withoutSavedGemini} from '../lib/server/migration-snapshot.ts';

const maxSnapshot=100_000_000,maxObject=5_000_000;
/** @returns {never} */
const fail=()=>{throw new Error('Private archive is incomplete, changed or unsupported.');};
async function privateDirectory(path) {
  const stat=await lstat(path);if(!stat.isDirectory()||stat.isSymbolicLink()||(stat.mode&0o077))fail();
}
async function readPrivate(path,max) {
  const file=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW);
  try {
    const stat=await file.stat();if(!stat.isFile()||(stat.mode&0o077)||stat.size>max)fail();
    const bytes=new Uint8Array(await file.readFile());if(bytes.byteLength>max)fail();return bytes;
  } finally {await file.close();}
}
async function writePrivate(path,bytes) {
  const file=await open(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
  try {await file.writeFile(bytes);await file.sync();}finally{await file.close();}
}
const objectPath=(directory,hash)=>join(directory,'objects',hash);
async function batches(values,operation) {
  // Bound memory and local object requests; settle the batch before propagating failure.
  for(let start=0;start<values.length;start+=8) {
    const results=await Promise.allSettled(values.slice(start,start+8).map(operation));
    const failed=results.find(result=>result.status==='rejected');if(failed)throw failed.reason;
  }
}

/** Local private archive only. A manifest is published only after all bytes and source rows are rechecked. */
export async function createMigrationArchive({directory,readSnapshot,readObject}) {
  const root=resolve(directory);await mkdir(root,{mode:0o700});await mkdir(join(root,'objects'),{mode:0o700});
  const snapshot=withoutSavedGemini(validateSnapshot(await readSnapshot())),snapshotBytes=Buffer.from(canonical(snapshot)+'\n');
  if(snapshotBytes.byteLength>maxSnapshot)fail();
  const references=referencedObjects(snapshot),objects=[],saved=new Set();
  await writePrivate(join(root,'snapshot.json'),snapshotBytes);
  await batches([...references],async([sourceKey,expected])=>{
    const bytes=await readObject(sourceKey);if(!(bytes instanceof Uint8Array)||bytes.byteLength>maxObject)fail();
    const sha256=digest(bytes);if(expected&&expected!==sha256)fail();
    if(!saved.has(sha256)) {saved.add(sha256);await writePrivate(objectPath(root,sha256),bytes);}
    objects.push({sourceKey,sha256,bytes:bytes.byteLength,contentType:sourceKey.startsWith(snapshot.owner+'/replay/')?'application/json':'text/plain'});
  });
  const sourceDigest=evidenceDigest(snapshot);
  if(sourceDigest!==evidenceDigest(withoutSavedGemini(validateSnapshot(await readSnapshot()))))fail();
  // Legacy code keys can be mutable. A second byte pass catches changes during export.
  await batches(objects,async row=>{
    const bytes=await readObject(row.sourceKey);
    if(!(bytes instanceof Uint8Array)||bytes.byteLength!==row.bytes||digest(bytes)!==row.sha256)fail();
  });
  if(sourceDigest!==evidenceDigest(withoutSavedGemini(validateSnapshot(await readSnapshot()))))fail();
  objects.sort((a,b)=>a.sourceKey.localeCompare(b.sourceKey));
  const manifest={format:'orbit-private-archive',version:1,createdAt:new Date().toISOString(),snapshotSha256:digest(snapshotBytes),sourceDigest,objects,
    sourceStableDuringRead:true,writersPaused:false,ownerMappingVerified:false,readyForCutover:false};
  // Validate written files as well as source bytes before making the archive usable.
  if(digest(await readPrivate(join(root,'snapshot.json'),maxSnapshot))!==manifest.snapshotSha256)fail();
  await batches(objects,async row=>{if(digest(await readPrivate(objectPath(root,row.sha256),maxObject))!==row.sha256)fail();});
  await writePrivate(join(root,'manifest.json'),canonical(manifest)+'\n');
  const verified=await readMigrationArchive(root);
  return {archiveSha256:verified.archiveSha256,...snapshotCounts(snapshot),objects:objects.length,objectBytes:objects.reduce((n,row)=>n+row.bytes,0),readyForCutover:false};
}

/** Validate the entire archive before any destination upload or database transaction. */
export async function readMigrationArchive(directory) {
  const root=resolve(directory);await privateDirectory(root);await privateDirectory(join(root,'objects'));
  const manifestBytes=await readPrivate(join(root,'manifest.json'),maxSnapshot);
  let manifest,snapshot;
  try {
    manifest=JSON.parse(Buffer.from(manifestBytes).toString('utf8'));
    if(manifest.format!=='orbit-private-archive'||manifest.version!==1||!Array.isArray(manifest.objects)
      ||manifest.readyForCutover!==false||manifest.ownerMappingVerified!==false||manifest.writersPaused!==false||manifest.sourceStableDuringRead!==true)fail();
    const bytes=await readPrivate(join(root,'snapshot.json'),maxSnapshot);if(digest(bytes)!==manifest.snapshotSha256)fail();
    snapshot=validateSnapshot(JSON.parse(Buffer.from(bytes).toString('utf8')));
    if(evidenceDigest(snapshot)!==manifest.sourceDigest)fail();
  } catch {fail();}
  const references=referencedObjects(snapshot),seen=new Set(),files=new Set();
  if(manifest.objects.length!==references.size)fail();
  for(const row of manifest.objects) {
    if(!row||!references.has(row.sourceKey)||seen.has(row.sourceKey)||!/^[a-f0-9]{64}$/.test(row.sha256)
      ||!Number.isSafeInteger(row.bytes)||row.bytes<0||row.bytes>maxObject
      ||row.contentType!==(row.sourceKey.startsWith(snapshot.owner+'/replay/')?'application/json':'text/plain')
      ||(references.get(row.sourceKey)&&references.get(row.sourceKey)!==row.sha256))fail();
    seen.add(row.sourceKey);files.add(row.sha256);
    const bytes=await readPrivate(objectPath(root,row.sha256),maxObject);
    if(bytes.byteLength!==row.bytes||digest(bytes)!==row.sha256)fail();
  }
  const actual=await readdir(join(root,'objects'));if(actual.length!==files.size||actual.some(name=>!files.has(name)))fail();
  const top=await readdir(root);if(top.length!==3||top.some(name=>!['manifest.json','snapshot.json','objects'].includes(name)))fail();
  // Return verified bytes on demand; recheck when copying so a later file edit cannot be imported.
  const lookup=new Map(manifest.objects.map(row=>[row.sourceKey,row]));
  return {snapshot,manifest,archiveSha256:digest(manifestBytes),readObject:async key=>{
    const row=lookup.get(key);if(!row)fail();const bytes=await readPrivate(objectPath(root,row.sha256),maxObject);
    if(bytes.byteLength!==row.bytes||digest(bytes)!==row.sha256)fail();return bytes;
  }};
}
