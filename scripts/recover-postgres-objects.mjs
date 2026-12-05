import {writeFile} from 'node:fs/promises';
import {createPostgresConnection} from '../lib/server/postgres-connection.ts';
import {PostgresPrivateObjects} from '../lib/server/postgres-private-objects.ts';
import {readPostgresSnapshot} from '../lib/server/postgres-migration.ts';
import {referencedObjects,evidenceDigest,digest} from '../lib/server/migration-snapshot.ts';
import {readMigrationArchive} from './migration-archive.mjs';

// Add verified, currently referenced bytes only. No source/bucket writes,
// workspace rewrites, old-byte substitution, account migration or environment changes.
let db,stage='inputs';
try{
 const [mode,reportPath,...archivePaths]=process.argv.slice(2),owners=(process.env.ORBIT_ALLOWED_USER_IDS||'').split(',').map(x=>x.trim()).filter(Boolean);
 if(!['--check','--apply'].includes(mode)||!reportPath||!archivePaths.length||owners.length!==1)throw new Error();
 const owner=owners[0],archives=[];
 stage='archive-validation';
 for(const path of archivePaths){const archive=await readMigrationArchive(path);if(archive.snapshot.owner!==owner)throw new Error();archives.push(archive);}
 globalThis.fetch=async()=>{throw new Error('Recovery never calls an external HTTP service.');};
 stage='database-readiness';
 db=createPostgresConnection(process.env);const objects=new PostgresPrivateObjects(db);await objects.verifyConfiguration();
 stage='current-snapshot';
 const before=await readPostgresSnapshot(db,owner);if(!before)throw new Error();
 const selected=[],unknown=[],missing=[];
 for(const [key,recordedHash] of referencedObjects(before)){
  // Current snapshot hashes are authoritative. Newer immutable code filenames
  // also embed the full content digest; old ID-only names establish no hash.
  const expected=recordedHash||key.match(/-([a-f0-9]{64})\.txt$/)?.[1];
  if(!expected){unknown.push(key);continue;}
  let candidate;
  for(const archive of archives){const entry=archive.manifest.objects.find(x=>x.sourceKey===key&&x.sha256===expected);if(entry){candidate={archive,entry};break;}}
  if(!candidate){missing.push(key);continue;}
  selected.push({key,expected,...candidate});
 }
 stage='verified-byte-copy';
 let recovered=0,bytes=0;
 if(mode==='--apply')for(const item of selected){
  const value=await item.archive.readObject(item.key);if(digest(value)!==item.expected)throw new Error();
  await objects.putImmutable(owner,item.key,value,item.entry.contentType);
  const stored=await objects.get(owner,item.key);if(!stored||digest(stored)!==item.expected)throw new Error();
  recovered++;bytes+=value.byteLength;
  if(recovered%100===0)console.log(JSON.stringify({verifiedObjectsCopied:recovered}));
 }
 stage='unchanged-source-check';
 const after=await readPostgresSnapshot(db,owner);if(!after||evidenceDigest(before)!==evidenceDigest(after))throw new Error();
 const report={checkedAt:new Date().toISOString(),mode,selected:selected.length,recovered,bytes,unknown:unknown.length,missing:missing.length,
  workspaceUnchanged:true,sourceArchivesUnchanged:true,completeCurrentBackup:false,
  unknownKeys:unknown,missingKeys:missing};
 stage='private-report';
 await writeFile(reportPath,JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});
 const {unknownKeys,missingKeys,...safe}=report;void unknownKeys;void missingKeys;console.log(JSON.stringify(safe));
}catch(error){console.error(JSON.stringify({stage,code:/^[A-Z0-9_]{2,40}$/.test(error?.code||'')?error.code:null}));console.error('Verified object recovery did not complete. Source progress and archives were not rewritten; identical copied objects can be retried safely.');process.exitCode=1;}
finally{await db?.close();}
