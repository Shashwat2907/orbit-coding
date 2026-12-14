import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,stat,lstat,symlink,chmod} from 'node:fs/promises';
import {join} from 'node:path';
import {createCipheriv,createDecipheriv,hkdfSync,randomBytes} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {hashPassword} from 'better-auth/crypto';
import {packPortableRecovery,unpackPortableRecovery} from '../scripts/portable-recovery.mjs';
import {createMigrationArchive} from '../scripts/migration-archive.mjs';
import {readD1Snapshot} from '../scripts/migration-d1.mjs';
import {destinationSnapshot,canonical,digest,evidenceDigest} from '../lib/server/migration-snapshot.ts';
import {readRecoveryBundle} from '../scripts/recovery-bundle.mjs';
import {encryptOwnerRecovery,decryptOwnerRecovery,type OwnerRecovery} from '../lib/auth/owner-recovery.ts';
import {migrationFixture,targetOwner as owner,otherOwner,legacyOwner} from './fixtures/migration-storage.ts';

const secret=Buffer.alloc(32,19).toString('base64'),email='portable-owner@fixture.invalid';
const magic=Buffer.from('ORBIT-RECOVERY-1\n'),headerBytes=magic.length+44;
// Independent encoder models a malformed package made by a key holder. Paths
// and inner manifests still need validation even when GCM authentication passes.
function encode(plain:Buffer){const salt=randomBytes(32),iv=randomBytes(12),header=Buffer.concat([magic,salt,iv]);const key=Buffer.from(hkdfSync('sha256',Buffer.from(secret,'base64'),salt,'orbit-portable-recovery-v1',32));const cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(Buffer.concat([header,Buffer.from(owner)]));return Buffer.concat([header,cipher.update(gzipSync(plain)),cipher.final(),cipher.getAuthTag()]);}
function decode(bytes:Buffer){const header=bytes.subarray(0,headerBytes),salt=header.subarray(magic.length,magic.length+32),iv=header.subarray(magic.length+32);const key=Buffer.from(hkdfSync('sha256',Buffer.from(secret,'base64'),salt,'orbit-portable-recovery-v1',32)),cipher=createDecipheriv('aes-256-gcm',key,iv);cipher.setAAD(Buffer.concat([header,Buffer.from(owner)]));cipher.setAuthTag(bytes.subarray(-16));return JSON.parse(gunzipSync(Buffer.concat([cipher.update(bytes.subarray(headerBytes,-16)),cipher.final()])).toString('utf8'));}
async function fixture(){
 const f=await migrationFixture(),learning=join(f.directory,'learning'),accountFile=join(f.directory,'account.enc.json'),file=join(f.directory,'portable.orbit-backup');
 const snapshot=destinationSnapshot(readD1Snapshot(f.path),owner);snapshot.root.metadata._credentials={};
 snapshot.root.metadata.additional={codeKey:owner+'/attempts/same.txt'};
 await createMigrationArchive({directory:learning,readSnapshot:async()=>snapshot,readObject:async(key:string)=>f.sourceValues.get(key.endsWith('/same.txt')?f.sourceKey:legacyOwner+key.slice(owner.length))||null});
 const account:OwnerRecovery={format:'orbit-owner-recovery',version:1,createdAt:new Date().toISOString(),
  user:{id:owner,name:'Portable owner',email,emailVerified:true,image:null,createdAt:'2026-11-01T00:00:00.000Z',updatedAt:'2026-11-01T00:00:00.000Z'},
  account:{id:'00000000-0000-4000-8000-000000000099',accountId:owner,userId:owner,providerId:'credential',password:await hashPassword('Portable fixture original password!'),createdAt:'2026-11-01T00:00:00.000Z',updatedAt:'2026-11-01T00:00:00.000Z'}};
 await writeFile(accountFile,encryptOwnerRecovery(account,owner,secret),{mode:0o600});
 const pack=()=>packPortableRecovery({accountFile,learningDirectory:learning,output:file,owner,credentialKey:secret});
 return {...f,learning,accountFile,file,snapshot,account,pack};
}

test('one encrypted portable file preserves account, all learning bytes and deduplicated objects without plaintext identifiers or keys',async()=>{
 const f=await fixture();
 try{
  const receipt=await f.pack();assert.equal(receipt.serverKeyIncluded,false);assert.equal(receipt.availableFiles,3);assert.equal(receipt.missingFiles,0);
  const bytes=await readFile(f.file);for(const value of [email,owner,secret,f.account.account.password,'My private history'])assert(!bytes.includes(Buffer.from(value)));
  // An encrypted download can have normal download permissions; extracted
  // plaintext must still be private.
  await chmod(f.file,0o644);
  const directory=join(f.directory,'unpacked');await unpackPortableRecovery({file:f.file,directory,owner,credentialKey:secret});
  const archive=await readRecoveryBundle(join(directory,'learning'));assert.equal(canonical(archive.snapshot),canonical(f.snapshot));
  assert.deepEqual(decryptOwnerRecovery(await readFile(join(directory,'account/owner-recovery.enc.json'),'utf8'),owner,secret),f.account);
  for(const path of [directory,join(directory,'account'),join(directory,'learning'),join(directory,'learning','objects')])assert.equal((await stat(path)).mode&0o777,0o700);
  assert.equal((await stat(join(directory,'learning/snapshot.json'))).mode&0o777,0o600);
 }finally{await f.close();}
});

test('wrong keys, wrong identities, corrupted/truncated ciphertext and symlinks fail before creating output',async()=>{
 const f=await fixture();
 try{
  await f.pack();const bytes=await readFile(f.file),directory=join(f.directory,'never-created');
  const unpack=(values={})=>unpackPortableRecovery({file:f.file,directory,owner,credentialKey:secret,...values});
  await assert.rejects(unpack({owner:otherOwner}));await assert.rejects(unpack({credentialKey:Buffer.alloc(32,20).toString('base64')}));
  for(const changed of [bytes.subarray(0,-1),Buffer.alloc(1),Buffer.concat([bytes.subarray(0,headerBytes),Buffer.from([bytes[headerBytes]^1]),bytes.subarray(headerBytes+1)])]){await writeFile(f.file,changed);await assert.rejects(unpack());}
  await writeFile(f.file,bytes);const link=join(f.directory,'link.orbit-backup');await symlink(f.file,link);await assert.rejects(unpack({file:link}));
  await assert.rejects(lstat(directory),{code:'ENOENT'});
 }finally{await f.close();}
});

test('authenticated malformed paths, duplicate entries, altered manifests and gzip expansion are rejected before extraction',async()=>{
 const f=await fixture();
 try{
  await f.pack();const payload=decode(await readFile(f.file)),directory=join(f.directory,'never-created');
  const changed=structuredClone(payload);changed.files[0].path='../../outside.env';
  const duplicate=structuredClone(payload);duplicate.files.push(duplicate.files[0]);
  const altered=structuredClone(payload);altered.files.find((r:{path:string})=>r.path==='learning/manifest.json').data=Buffer.from('{}').toString('base64');
  for(const value of [changed,duplicate,altered]){await writeFile(f.file,encode(Buffer.from(JSON.stringify(value))));await assert.rejects(unpackPortableRecovery({file:f.file,directory,owner,credentialKey:secret}));}
  await writeFile(f.file,encode(Buffer.alloc(50_000_001)));await assert.rejects(unpackPortableRecovery({file:f.file,directory,owner,credentialKey:secret}));
  await assert.rejects(lstat(directory),{code:'ENOENT'});
 }finally{await f.close();}
});

test('packing and unpacking cannot replace an existing artifact or target directory',async()=>{
 const f=await fixture();
 try{
  await f.pack();const original=await readFile(f.file);await assert.rejects(f.pack());assert((await readFile(f.file)).equals(original));
  await assert.rejects(unpackPortableRecovery({file:f.file,directory:f.learning,owner,credentialKey:secret}));
  assert.equal(canonical((await readRecoveryBundle(f.learning)).snapshot),canonical(f.snapshot));
 }finally{await f.close();}
});

test('a legacy input archive is verified, and a replacement portable package omits Gemini key material',async()=>{
 const f=await fixture();try{
  const legacy=structuredClone(f.snapshot);
  legacy.root.metadata._credentials={GEMINI_API_KEY:'legacy-sealed-value'};
  legacy.runtime.push({name:'speech-model',data:{fingerprint:'legacy-fingerprint'},updatedAt:legacy.root.updatedAt});
  const manifestPath=join(f.learning,'manifest.json'),manifest=JSON.parse(await readFile(manifestPath,'utf8'));
  const bytes=Buffer.from(canonical(legacy)+'\n');
  await writeFile(join(f.learning,'snapshot.json'),bytes);
  await writeFile(manifestPath,canonical({...manifest,snapshotSha256:digest(bytes),sourceDigest:evidenceDigest(legacy)})+'\n');
  await f.pack();
  const packageBytes=await readFile(f.file),payload=decode(packageBytes);
  const saved=payload.files.find((row:{path:string})=>row.path==='learning/snapshot.json');
  assert.doesNotMatch(Buffer.from(saved.data,'base64').toString('utf8'),/legacy-sealed-value|legacy-fingerprint/);
  const directory=join(f.directory,'legacy-unpacked');
  await unpackPortableRecovery({file:f.file,directory,owner,credentialKey:secret});
  assert.equal(canonical((await readRecoveryBundle(join(directory,'learning'))).snapshot),canonical(f.snapshot));
  assert((await readFile(join(f.learning,'snapshot.json'))).equals(bytes));
 }finally{await f.close();}
});
