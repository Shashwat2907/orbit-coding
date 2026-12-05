import {lstat,writeFile,open,constants} from 'node:fs/promises';
import {createConnection} from 'node:net';
import {createClient} from '@supabase/supabase-js';
import {z} from 'zod';
import {readMigrationArchive} from './migration-archive.mjs';
import {readD1Snapshot} from './migration-d1.mjs';
import {canonical,evidenceDigest,digest,destinationSnapshot} from '../lib/server/migration-snapshot.ts';
import {createPostgresConnection} from '../lib/server/postgres-connection.ts';
import {inspectPostgresStorage} from '../lib/server/postgres-readiness.ts';
import {privateObjectsFromEnvironment} from '../lib/server/private-objects.ts';
import {importMigrationArchive,readPostgresSnapshot,verifyMigrationArchive} from '../lib/server/postgres-migration.ts';
import {attachMigratedSheetMapping,sourceWithSheetMapping} from '../lib/server/migration-sheet-mapping.ts';
import {parseSheetMapping} from '../lib/server/sheet-context-node.ts';
import {verifyMigrationCredentials} from '../lib/server/migration-credentials.ts';

// Operator-only, explicit input. No application route, discovery, migration on
// startup, role escalation, seed fallback, provider inference or source writes.
const schema=z.object({format:z.literal('orbit-migration-plan'),version:z.literal(1),
 sourceDatabase:z.string().min(1),archiveDirectory:z.string().min(1),sourceOwner:z.string().min(1),
 targetOwner:z.string().guid(),archiveSha256:z.string().regex(/^[a-f0-9]{64}$/),sheetMapping:z.unknown(),
}).strict();
async function stopped() {
 for(const port of [5173,5174]) {
  const listening=await new Promise((resolve,reject)=>{
   const socket=createConnection({host:'127.0.0.1',port});
   socket.setTimeout(2000);socket.once('connect',()=>{socket.destroy();resolve(true);});
   socket.once('error',error=>{socket.destroy();if(error.code==='ECONNREFUSED')resolve(false);else reject(new Error('Cannot verify local writer state.'));});
   socket.once('timeout',()=>{socket.destroy();reject(new Error('Cannot verify local writer state.'));});
  });
  if(listening)throw new Error('Pause both local preview writers before importing.');
 }
}
let db,stage='private-plan';
try {
 const [planPath,reportPath,flag,...extra]=process.argv.slice(2);
 if(!planPath||!reportPath||flag!=='--apply'||extra.length)throw new Error('Explicit private plan, report and apply flag required.');
 const info=await lstat(planPath);if(!info.isFile()||info.isSymbolicLink()||(info.mode&0o077)||info.size>2_000_000)throw new Error('Private plan permissions are invalid.');
 const file=await open(planPath,constants.O_RDONLY|constants.O_NOFOLLOW);let raw;
 try{raw=await file.readFile('utf8');}finally{await file.close();}
 const plan=schema.parse(JSON.parse(raw)),mapping=parseSheetMapping(plan.sheetMapping);
 const allowed=(process.env.ORBIT_ALLOWED_USER_IDS||'').split(',').map(value=>value.trim()).filter(Boolean);
 if(allowed.length!==1||allowed[0]!==plan.targetOwner||process.env.ORBIT_WORKER_ENABLED!=='0')throw new Error('Private target or paused worker mismatch.');
 try {await lstat(reportPath);throw new Error('Report already exists.');}catch(error){if(error.code!=='ENOENT')throw error;}
 stage='archive-validation';const archive=await readMigrationArchive(plan.archiveDirectory);
 if(archive.archiveSha256!==plan.archiveSha256||archive.snapshot.owner!==plan.sourceOwner||archive.snapshot.backend!=='d1')throw new Error('Explicit archive/owner mapping mismatch.');
 // This cutover is small. Refuse a large transfer until its free-tier usage has
 // been reviewed, rather than silently consuming an unbounded storage allowance.
 if(archive.manifest.objects.reduce((n,row)=>n+row.bytes,0)>50_000_000)throw new Error('Transfer exceeds this reviewed free-tier migration limit.');
 await verifyMigrationCredentials(archive.snapshot,process.env.CREDENTIAL_KEY);
 const stable=()=>{if(evidenceDigest(readD1Snapshot(plan.sourceDatabase,plan.sourceOwner))!==archive.manifest.sourceDigest)throw new Error('Legacy source changed; do not activate this destination.');};
 stage='writer-pause';await stopped();stable();
 stage='real-auth-owner';
 const auth=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_STORAGE_SECRET_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(url,init)=>fetch(url,{...init,signal:AbortSignal.timeout(20000)})}});
 const {data,error}=await auth.auth.admin.getUserById(plan.targetOwner),user=data?.user;
 if(error||user?.id!==plan.targetOwner||user.is_anonymous||!user.last_sign_in_at||!user.email_confirmed_at||Date.parse(user.banned_until||'')>Date.now())throw new Error('Previously verified real Auth account is unavailable.');
 db=createPostgresConnection(process.env);const objects=privateObjectsFromEnvironment(process.env,db);
 stage='storage-readiness';await inspectPostgresStorage(db);await objects.verifyConfiguration();
 stage='immutable-import';console.log('Copying verified archive objects to private storage; worker and previews remain paused.');
 const existing=await readPostgresSnapshot(db,plan.targetOwner);
 const mappedSource=existing?sourceWithSheetMapping(archive.snapshot,existing,mapping,archive.archiveSha256):null;
 const completedRetry=existing&&canonical(existing)===canonical(destinationSnapshot(mappedSource,plan.targetOwner));
 const result=completedRetry?
  {...await verifyMigrationArchive({db,objects,archive:{...archive,snapshot:mappedSource},targetOwner:plan.targetOwner}),result:'already-migrated',discardedLeases:archive.snapshot.operational.leases.length}:
  await importMigrationArchive({db,objects,archive,targetOwner:plan.targetOwner});
 stable();await stopped();
 stage='sheet-mapping';const before=await readPostgresSnapshot(db,plan.targetOwner);
 const mapped=await attachMigratedSheetMapping({db,owner:plan.targetOwner,expectedRevision:archive.snapshot.root.revision,mapping,archiveSha256:archive.archiveSha256});
 const after=await readPostgresSnapshot(db,plan.targetOwner),expected=structuredClone(before);
 if(mapped.attached) {
  expected.root.revision=mapped.revision;expected.root.metadata.revision=mapped.revision;expected.root.updatedAt=after.root.updatedAt;
  const row=expected.records.find(row=>row.kind==='connections'&&row.id==='sheets');
  row.data={...row.data,data:{...(row.data.data||{}),mapping,mappingMigration:{archiveSha256:archive.archiveSha256}}};
  row.version++;row.updatedAt=after.records.find(row=>row.kind==='connections'&&row.id==='sheets').updatedAt;
 }
 if(canonical(expected)!==canonical(after))throw new Error('Unexpected data changed while attaching the Sheets mapping.');
 stable();await stopped();
 stage='private-receipt';const receipt={createdAt:new Date().toISOString(),sourceArchiveSha256:archive.archiveSha256,
  sourceRevision:archive.snapshot.root.revision,realAuthOwnerVerified:true,localPreviewsStopped:true,
  ...result,sheetMapping:{...mapped,tasks:Object.keys(mapping.taskOrigins).length,problems:Object.keys(mapping.problemOrigins).length,checks:Object.keys(mapping.checkRows).length},
  destinationEvidenceSha256:digest(canonical(after)),sourceStillUnchanged:true,writerActivated:false};
 // Result's low-level verification intentionally does not assert Auth ownership;
 // this wrapper records its separate real Auth check above, never an email match.
 await writeFile(reportPath,JSON.stringify(receipt,null,2)+'\n',{flag:'wx',mode:0o600});
 console.log(JSON.stringify({imported:true,records:result.records,replayEvents:result.replayEvents,objects:result.objects,
  verifiedRealOwner:true,sourceRevision:archive.snapshot.root.revision,targetRevision:mapped.revision,sheetMappingAttached:mapped.attached,
  sourceUnchanged:true,writerActivated:false}));
} catch(error) {
 const code=/^[A-Z0-9_]{2,64}$/.test(error?.code||'')?error.code:undefined;
 console.error(JSON.stringify({migrationFailed:true,stage,...(code?{code}:{}),writerActivated:false,
  instruction:'Keep previews and worker paused. Inspect source/target before retry; do not delete or overwrite existing progress.'}));
 process.exitCode=1;
} finally {await db?.close();}
