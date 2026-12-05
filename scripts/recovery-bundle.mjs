import {constants} from 'node:fs';
import {open,lstat,readdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {digest,evidenceDigest,referencedObjects,validateSnapshot} from '../lib/server/migration-snapshot.ts';
import {readMigrationArchive} from './migration-archive.mjs';

const fail=()=>{throw new Error('The private recovery bundle is invalid, changed or inaccessible.');};
async function privateDirectory(path){const stat=await lstat(path);if(!stat.isDirectory()||stat.isSymbolicLink()||(stat.mode&0o077))fail();}
export async function readPrivateRecoveryFile(path,max){
 const file=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW);
 try{const stat=await file.stat();if(!stat.isFile()||(stat.mode&0o077)||stat.size>max)fail();const bytes=await file.readFile();if(bytes.length>max)fail();return bytes;}
 finally{await file.close();}
}
/** Accept a complete native archive or an explicitly disclosed partial-file bundle. */
export async function readRecoveryBundle(directory){
 try{
  const root=resolve(directory);await privateDirectory(root);
  const top=await readdir(root);
  if(top.includes('manifest.json'))return {...await readMigrationArchive(root),unavailable:[]};
  if(top.length!==3||top.some(name=>!['recovery.json','snapshot.json','objects'].includes(name)))fail();
  await privateDirectory(join(root,'objects'));
  const raw=await readPrivateRecoveryFile(join(root,'snapshot.json'),100_000_000);
  const manifest=JSON.parse((await readPrivateRecoveryFile(join(root,'recovery.json'),15_000_000)).toString('utf8'));
  const snapshot=validateSnapshot(JSON.parse(raw.toString('utf8'))),refs=referencedObjects(snapshot);
  if(manifest.format!=='orbit-recovery-bundle'||manifest.version!==1||manifest.owner!==snapshot.owner
   ||manifest.snapshotSha256!==digest(raw)||manifest.sourceDigest!==evidenceDigest(snapshot)
   ||!Array.isArray(manifest.objects)||!Array.isArray(manifest.missingKeys)||manifest.objects.length+manifest.missingKeys.length!==refs.size
   ||manifest.complete!==(manifest.missingKeys.length===0))fail();
  const missing=new Set(manifest.missingKeys),lookup=new Map(),files=new Set();
  if(missing.size!==manifest.missingKeys.length||[...missing].some(key=>!refs.has(key)))fail();
  for(const row of manifest.objects){
   if(!row||!refs.has(row.sourceKey)||lookup.has(row.sourceKey)||missing.has(row.sourceKey)
    ||!/^[a-f0-9]{64}$/.test(row.sha256)||!Number.isSafeInteger(row.bytes)||row.bytes<0||row.bytes>5_000_000
    ||refs.get(row.sourceKey)&&refs.get(row.sourceKey)!==row.sha256
    ||row.contentType!==(row.sourceKey.startsWith(snapshot.owner+'/replay/')?'application/json':'text/plain'))fail();
   lookup.set(row.sourceKey,row);files.add(row.sha256);
  }
  const names=await readdir(join(root,'objects'));if(names.length!==files.size||names.some(name=>!files.has(name)))fail();
  const readObject=async key=>{const row=lookup.get(key);if(!row)fail();const bytes=await readPrivateRecoveryFile(join(root,'objects',row.sha256),5_000_000);if(bytes.length!==row.bytes||digest(bytes)!==row.sha256)fail();return bytes;};
  // Verify every available file before the caller can start a restore.
  for(const key of lookup.keys())await readObject(key);
  return {snapshot,manifest:{objects:manifest.objects},readObject,unavailable:[...missing]};
 }catch{throw new Error('The private recovery bundle is invalid, changed or inaccessible.');}
}
