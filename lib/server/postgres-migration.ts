import {ownedTransaction,type TransactionalSql,type SqlTransaction} from './postgres-repository.ts';
import {canonical,destinationSnapshot,digest,referencedObjects,snapshotCounts,validateSnapshot,withoutSavedGemini,type MigrationSnapshot} from './migration-snapshot.ts';
import {copyOwnedObjects,type ObjectTransfer,type PrivateObjects} from './private-objects.ts';
import {migrationBatches} from './migration-batches.ts';

type Archive={snapshot:MigrationSnapshot;manifest:{objects:ObjectTransfer[]};readObject:(key:string)=>Promise<Uint8Array|null>};
const mismatch=()=>{throw new Error('Destination differs from the archive. Existing progress was not replaced.');};
function archiveEntries(archive:Archive,source:MigrationSnapshot,unavailable:string[]=[]) {
  const entries=archive.manifest.objects,references=referencedObjects(source),keys=new Set(entries.map(row=>row.sourceKey));
  const missing=new Set(unavailable);
  if(missing.size!==unavailable.length||unavailable.some(key=>!references.has(key)||keys.has(key))
    ||entries.length+missing.size!==references.size||keys.size!==entries.length||[...references.keys()].some(key=>!keys.has(key)&&!missing.has(key))
    ||entries.some(row=>!references.has(row.sourceKey))
    ||entries.some(row=>!Number.isSafeInteger(row.bytes)||row.bytes<0||row.bytes>5_000_000||!/^[a-f0-9]{64}$/.test(row.sha256)
      ||row.contentType!==(row.sourceKey.startsWith(source.owner+'/replay/')?'application/json':'text/plain')
      ||(references.get(row.sourceKey)&&references.get(row.sourceKey)!==row.sha256)))throw new Error('Archive object manifest is incomplete or invalid.');
  return entries;
}
const columns:Record<string,string[]>={workspaces:['owner','revision','metadata','updated_at'],
  records:['owner','kind','id','position','version','data','occurred_at','updated_at'],
  editor_events:['owner','id','device_id','episode_id','sequence','problem_identity','problem_url','provider','occurred_at','active_ms','engaged_ms','kind','object_key','content_hash','expires_at'],
  editing_activity:['owner','day','version','seconds','intervals'],sync_leases:['owner','token','expires_at'],
  replay_deletions:['owner','object_key','queued_at'],deleted_editor_episodes:['owner','episode_id','deleted_at'],runtime_values:['owner','name','data','updated_at']};
async function archiveSchema(tx:SqlTransaction) {
  const actual=(await tx.query<{table_name:string;column_name:string}>(`SELECT c.relname AS table_name,a.attname AS column_name
    FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='orbit_runtime' AND c.relkind IN ('r','p','v','m','f') AND a.attnum>0 AND NOT a.attisdropped`)).rows;
  const expected=Object.entries(columns).flatMap(([table,names])=>names.map(name=>table+'.'+name));
  // Database-backed blobs use the SAME object manifest/byte transport as disk or
  // bucket storage. Recognize their exact optional schema; do not silently admit
  // arbitrary new tables/columns or serialize bytes into the metadata snapshot.
  const blobColumns=['owner','object_key','sha256','content_type','bytes','created_at'];
  // Aggregate usage is an optional operational ledger. It is deliberately not
  // copied or reset by a learning archive; new-host budgets must be reconciled
  // with provider usage before optional processing resumes. Admit only its
  // exact known shape, retaining the unknown-schema rejection below.
  const usageColumns=['owner','period','process_id','returned_bytes','queries','transactions','created_at','updated_at'];
  const usage=actual.filter(row=>row.table_name==='transfer_usage');
  const blobs=actual.filter(row=>row.table_name==='private_objects'),records=actual.filter(row=>!['private_objects','transfer_usage'].includes(row.table_name));
  if((blobs.length!==0&&(blobs.length!==blobColumns.length||blobs.some(row=>!blobColumns.includes(row.column_name))))
    ||(usage.length!==0&&(usage.length!==usageColumns.length||usage.some(row=>!usageColumns.includes(row.column_name))))
    ||records.length!==expected.length||records.some(row=>!expected.includes(row.table_name+'.'+row.column_name)))throw new Error('Unrecognized independent archive schema.');
}
/** Explicit private archive transport, never an HTTP route or application startup migration. */
async function readInside(tx:SqlTransaction,owner:string):Promise<MigrationSnapshot|null> {
  await archiveSchema(tx);
  const root=(await tx.query<MigrationSnapshot['root']>(`SELECT revision,metadata,updated_at::text AS "updatedAt" FROM orbit_runtime.workspaces WHERE owner=$1`,[owner])).rows[0];
  if(!root)return null;
  const records=(await tx.query<MigrationSnapshot['records'][number]>(`SELECT kind,id,position,version,data,occurred_at::text AS "occurredAt",updated_at::text AS "updatedAt" FROM orbit_runtime.records WHERE owner=$1`,[owner])).rows;
  const events=(await tx.query<MigrationSnapshot['events'][number]>(`SELECT id,device_id AS "deviceId",episode_id AS "episodeId",sequence,problem_identity AS "problemIdentity",
    problem_url AS "problemUrl",provider,occurred_at::text AS "occurredAt",active_ms AS "activeMs",engaged_ms AS "engagedMs",kind,object_key AS "objectKey",content_hash AS "contentHash",expires_at::text AS "expiresAt"
    FROM orbit_runtime.editor_events WHERE owner=$1`,[owner])).rows;
  const activity=(await tx.query<MigrationSnapshot['activity'][number]>(`SELECT day::text,version,seconds,intervals FROM orbit_runtime.editing_activity WHERE owner=$1`,[owner])).rows;
  const deletions=(await tx.query<MigrationSnapshot['deletions'][number]>(`SELECT object_key AS "objectKey",queued_at::text AS "queuedAt" FROM orbit_runtime.replay_deletions WHERE owner=$1`,[owner])).rows;
  const deletedEpisodes=(await tx.query<MigrationSnapshot['deletedEpisodes'][number]>(`SELECT episode_id AS "episodeId",deleted_at::text AS "deletedAt" FROM orbit_runtime.deleted_editor_episodes WHERE owner=$1`,[owner])).rows;
  const runtime=(await tx.query<MigrationSnapshot['runtime'][number]>(`SELECT name,data,updated_at::text AS "updatedAt" FROM orbit_runtime.runtime_values WHERE owner=$1`,[owner])).rows;
  const leases=(await tx.query<MigrationSnapshot['operational']['leases'][number]>(`SELECT token,expires_at::text AS "expiresAt" FROM orbit_runtime.sync_leases WHERE owner=$1`,[owner])).rows;
  return withoutSavedGemini(validateSnapshot({format:'orbit-owned-snapshot',version:1,backend:'postgres',owner,root,records,events,activity,deletions,deletedEpisodes,runtime,operational:{leases,legacy:null}}));
}
export function readPostgresSnapshot(db:TransactionalSql,owner:string) {return ownedTransaction(db,owner,tx=>readInside(tx,owner));}

function matches(current:MigrationSnapshot,expected:MigrationSnapshot) {
  // A lease means the target may be processing work. Do not accept a retry against it.
  if(current.operational.leases.length||canonical(current)!==canonical(expected))mismatch();
}
async function chunks<T>(values:T[],run:(batch:T[])=>Promise<unknown>) {
  for(let start=0;start<values.length;start+=100)await run(values.slice(start,start+100));
}
async function insertSnapshot(tx:SqlTransaction,s:MigrationSnapshot) {
  const owner=s.owner;
  await tx.query('INSERT INTO orbit_runtime.workspaces(owner,revision,metadata,updated_at) VALUES($1,$2,$3::jsonb,$4)',[owner,s.root.revision,JSON.stringify(s.root.metadata),s.root.updatedAt]);
  await chunks(s.records,rows=>tx.query(`INSERT INTO orbit_runtime.records(owner,kind,id,position,version,data,occurred_at,updated_at)
    SELECT $1,kind,id,position,version,data,"occurredAt","updatedAt"
    FROM jsonb_to_recordset($2::jsonb) AS r(kind text,id text,position integer,version integer,data jsonb,"occurredAt" timestamptz,"updatedAt" timestamptz)`,[owner,JSON.stringify(rows)]));
  await chunks(s.events,rows=>tx.query(`INSERT INTO orbit_runtime.editor_events(owner,id,device_id,episode_id,sequence,problem_identity,problem_url,provider,occurred_at,active_ms,engaged_ms,kind,object_key,content_hash,expires_at)
    SELECT $1,id,"deviceId","episodeId",sequence,"problemIdentity","problemUrl",provider,"occurredAt","activeMs","engagedMs",kind,"objectKey","contentHash","expiresAt"
    FROM jsonb_to_recordset($2::jsonb) AS r(id uuid,"deviceId" uuid,"episodeId" uuid,sequence integer,"problemIdentity" text,"problemUrl" text,provider text,"occurredAt" timestamptz,"activeMs" integer,"engagedMs" integer,kind text,"objectKey" text,"contentHash" text,"expiresAt" timestamptz)`,[owner,JSON.stringify(rows)]));
  await chunks(s.activity,rows=>tx.query(`INSERT INTO orbit_runtime.editing_activity(owner,day,version,seconds,intervals)
    SELECT $1,day,version,seconds,intervals FROM jsonb_to_recordset($2::jsonb) AS r(day date,version integer,seconds integer,intervals jsonb)`,[owner,JSON.stringify(rows)]));
  await chunks(s.deletions,rows=>tx.query(`INSERT INTO orbit_runtime.replay_deletions(owner,object_key,queued_at)
    SELECT $1,"objectKey","queuedAt" FROM jsonb_to_recordset($2::jsonb) AS r("objectKey" text,"queuedAt" timestamptz)`,[owner,JSON.stringify(rows)]));
  await chunks(s.deletedEpisodes,rows=>tx.query(`INSERT INTO orbit_runtime.deleted_editor_episodes(owner,episode_id,deleted_at)
    SELECT $1,"episodeId","deletedAt" FROM jsonb_to_recordset($2::jsonb) AS r("episodeId" uuid,"deletedAt" timestamptz)`,[owner,JSON.stringify(rows)]));
  await chunks(s.runtime,rows=>tx.query(`INSERT INTO orbit_runtime.runtime_values(owner,name,data,updated_at)
    SELECT $1,name,data,"updatedAt" FROM jsonb_to_recordset($2::jsonb) AS r(name text,data jsonb,"updatedAt" timestamptz)`,[owner,JSON.stringify(rows)]));
}

/** Caller must verify the real Auth owner before a live run. This function cannot infer account identity. */
export async function importMigrationArchive(input:{db:TransactionalSql;objects:PrivateObjects;archive:Archive;targetOwner:string}) {
  return importArchive(input);
}

/** Recovery preserves all records/references and explicitly accounts for every missing file.
 * Normal full archives still require every referenced object; this is not a fallback. */
export async function importRecoveryBundle(input:{db:TransactionalSql;objects:PrivateObjects;archive:Archive;targetOwner:string;unavailable:string[]}) {
  return importArchive(input,input.unavailable);
}

async function importArchive(input:{db:TransactionalSql;objects:PrivateObjects;archive:Archive;targetOwner:string},unavailable:string[]=[]) {
  const {db,objects,archive,targetOwner}=input,source=validateSnapshot(archive.snapshot),expected=destinationSnapshot(source,targetOwner);
  const entries=archiveEntries(archive,source,unavailable);
  const current=await readPostgresSnapshot(db,targetOwner);if(current)matches(current,expected);
  // Check all source bytes before the first upload. Recheck each during copy as well.
  for(const row of entries) {
    const bytes=await archive.readObject(row.sourceKey);
    if(!bytes||bytes.byteLength!==row.bytes||digest(bytes)!==row.sha256)throw new Error('Archive object verification failed.');
  }
  const copy=()=>copyOwnedObjects({sourceOwner:source.owner,targetOwner,entries,readSource:archive.readObject,target:objects});
  if(!objects.needsWorkspaceBeforeCopy)await copy();
  const result=await ownedTransaction(db,targetOwner,async tx=>{
    const existing=(await tx.query('SELECT revision FROM orbit_runtime.workspaces WHERE owner=$1 FOR UPDATE',[targetOwner])).rows;
    if(existing.length) {matches((await readInside(tx,targetOwner))!,expected);return 'already-identical';}
    await insertSnapshot(tx,expected);matches((await readInside(tx,targetOwner))!,expected);return 'imported';
  });
  // Database blobs reference the workspace. Preserve that foreign key instead
  // of disabling it. A failed copy leaves an exact, paused snapshot that can
  // safely retry; only the final byte verification returns a success receipt.
  if(objects.needsWorkspaceBeforeCopy)await copy();
  const verification=await verifyArchive({db,objects,archive,targetOwner},unavailable);
  return {...verification,result,discardedLeases:source.operational.leases.length};
}

/** Read-only full equality and file-byte reconciliation; counts alone are insufficient. */
export async function verifyMigrationArchive(input:{db:TransactionalSql;objects:PrivateObjects;archive:Archive;targetOwner:string}) {
  return verifyArchive(input);
}
export async function verifyRecoveryBundle(input:{db:TransactionalSql;objects:PrivateObjects;archive:Archive;targetOwner:string;unavailable:string[]}) {
  return verifyArchive(input,input.unavailable);
}
async function verifyArchive(input:{db:TransactionalSql;objects:PrivateObjects;archive:Archive;targetOwner:string},unavailable:string[]=[]) {
  const {db,objects,archive,targetOwner}=input,source=validateSnapshot(archive.snapshot),expected=destinationSnapshot(source,targetOwner),entries=archiveEntries(archive,source,unavailable);
  const current=await readPostgresSnapshot(db,targetOwner);if(!current)mismatch();matches(current!,expected);
  if(objects.verifyImmutableBatch){
    for(let i=0;i<entries.length;i+=50)await objects.verifyImmutableBatch(targetOwner,entries.slice(i,i+50).map(row=>({key:targetOwner+row.sourceKey.slice(source.owner.length),sha256:row.sha256,bytes:row.bytes})));
  }else await migrationBatches(entries,async row=>{
    const key=targetOwner+row.sourceKey.slice(archive.snapshot.owner.length),bytes=await objects.get(targetOwner,key);
    if(!bytes||bytes.byteLength!==row.bytes||digest(bytes)!==row.sha256)throw new Error('Destination object verification failed.');
  });
  return {...snapshotCounts(expected),objects:archive.manifest.objects.length,unavailableObjects:unavailable.length,completeObjectRecovery:unavailable.length===0,evidenceSha256:digest(canonical(expected)),recordsVerified:true,objectBytesVerified:true,ownerMappingVerified:false,readyForCutover:false};
}
