import {mkdir,writeFile,realpath} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {createPostgresConnection} from '../lib/server/postgres-connection.ts';
import {inspectPostgresStorage} from '../lib/server/postgres-readiness.ts';
import {readPostgresSnapshot} from '../lib/server/postgres-migration.ts';
import {canonical,digest,snapshotCounts} from '../lib/server/migration-snapshot.ts';
import {verifyMigrationCredentials} from '../lib/server/migration-credentials.ts';
import {FilesystemPrivateObjects} from '../lib/server/filesystem-private-objects.ts';
import {recoveryInventory} from '../lib/server/recovery-inventory.ts';
import {readMigrationArchive} from './migration-archive.mjs';

// Read-only current Postgres export and comparison with explicitly selected local
// archives. No provider storage/download calls, signup, schema change or inference.
// An incomplete inventory deliberately has no migration archive manifest.
let db,stage='inputs';
try{
 const [directory,...paths]=process.argv.slice(2);
 const allowed=(process.env.ORBIT_ALLOWED_USER_IDS||'').split(',').map(value=>value.trim()).filter(Boolean);
 if(!directory||!paths.length||allowed.length!==1)throw new Error('One explicitly allowed account, local archives and a new private directory are required.');
 const owner=allowed[0],root=resolve(directory);
 new FilesystemPrivateObjects(root);
 if(await realpath(dirname(root))!==dirname(root))throw new Error('Use a canonical private path.');
 const archives=[];for(const path of paths)archives.push(await readMigrationArchive(path));
 if(archives.some(archive=>archive.snapshot.owner!==owner))throw new Error('Archive account mismatch.');
 // Block accidental Auth, Storage, mail or AI calls. Only pg's verified-TLS
 // read connection is used, for one consistent snapshot rather than polling.
 globalThis.fetch=async()=>{throw new Error('External HTTP is disabled during recovery inventory.');};
 db=createPostgresConnection(process.env);stage='private-database-read';
 await inspectPostgresStorage(db);
 const source=await readPostgresSnapshot(db,owner);if(!source)throw new Error('Account unavailable.');
 stage='local-recovery-comparison';
 const credentials=await verifyMigrationCredentials(source,process.env.CREDENTIAL_KEY);
 const inventory=recoveryInventory(source,archives),bytes=Buffer.from(canonical(source)+'\n');
 await mkdir(root,{mode:0o700});
 await writeFile(join(root,'snapshot.json'),bytes,{flag:'wx',mode:0o600});
 const report={...inventory,...snapshotCounts(source),...credentials,createdAt:new Date().toISOString(),
  snapshotSha256:digest(bytes),sourceReadOnly:true,consistentPointInTimeSnapshot:true,
  localArchives:archives.map(archive=>({sha256:archive.archiveSha256,createdAt:archive.manifest.createdAt})),
  limitation:'Private point-in-time database export and local-byte inventory, not a complete recovery archive. Missing/current-hash-unknown objects require source-byte recovery before cutover.'};
 await writeFile(join(root,'inventory.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});
 console.log(JSON.stringify({records:report.records,replayEvents:report.replayEvents,referenced:report.referenced,
  verifiedFromArchive:report.verifiedFromArchive,missingFromArchives:report.missingFromArchives,
  hashMismatches:report.hashMismatches,currentHashUnknown:report.currentHashUnknown,
  sourceReadOnly:true,allReferencedBytesRecovered:report.allReferencedBytesRecovered,readyForCutover:false}));
}catch{console.error(JSON.stringify({recoveryInventoryFailed:true,stage,sourceReadOnly:true,readyForCutover:false}));process.exitCode=1;}
finally{await db?.close();}
