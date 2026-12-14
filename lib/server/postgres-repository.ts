import {z} from 'zod';
import {scheduledSyncCheckpoint,syncFence} from './sync-fence.ts';
import {lockSyncFence} from './postgres-sync-fence.ts';
import {checkConversationReset,type ResetContextResult,type ResetConversation,type ConversationReset} from '../domain/conversation-context.ts';
import type {Workspace} from '../domain/types';
import {collections, splitWorkspace, joinWorkspace, type Collection, type RecordRow} from './records.ts';
import {editingActivityRestore, type EditingActivityRow, type ActivityVersion} from './editing-restore.ts';
import type {DeviceGrantKey} from './storage-types.ts';
import {captureReceiptKey,captureReceiptVersion,takeCaptureReceipt,type CaptureFingerprint} from './capture-receipt.ts';
import type {PostgresTransferOptions} from './transfer-context.ts';

export interface SqlTransaction {
  query<T>(sql: string, parameters?: unknown[]): Promise<{rows: T[]}>;
}
/** The connection implementation must commit/roll back on the SAME connection. */
export interface TransactionalSql {
  transaction<T>(run: (connection: SqlTransaction) => Promise<T>,context?:PostgresTransferOptions&{owner:string}): Promise<T>;
}
type StoredRecord = {kind: Collection; id: string; position: number; version: number; data: Record<string, unknown>};
type Root = {revision: number; metadata: Record<string, unknown>};
type RecordStamp = {kind: Collection; id: string; position: number; version: number; fingerprint: string};
type Snapshot = {revision: number; json: string; stamps: RecordStamp[]; bytes: number};
const recordKey=(kind:string,id:string)=>kind+'\0'+id;
const ownerId = z.string().guid();
const revision = z.number().int().positive();
const historyKind = z.enum(['attempts', 'messages', 'sessions', 'development']);

export function ownedTransaction<T>(db: TransactionalSql, owner: string, run: (tx: SqlTransaction) => Promise<T>,options?:PostgresTransferOptions) {
  const verifiedOwner = ownerId.parse(owner);
  return db.transaction(async tx => {
    await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    // One round trip for transaction-local ownership and limits. Separate SETs
    // multiplied WAN latency and exhausted the small pool's acquisition window.
    await tx.query(`SELECT set_config('orbit.owner_id',$1,true),
      set_config('statement_timeout','10s',true),set_config('lock_timeout','2s',true),
      set_config('idle_in_transaction_session_timeout','15s',true)`, [verifiedOwner]);
    return run(tx);
  },{...options,owner:verifiedOwner});
}

/** Owner-scoped Postgres storage with optimistic workspace revisions. */
export class PostgresWorkspaceRepository {
  private readonly db: TransactionalSql;
  // A revision check still runs inside every owner-scoped transaction. Retain
  // only detached snapshots, bounded by owner count and serialized memory size.
  private readonly snapshots = new Map<string, Snapshot>();
  private snapshotBytes = 0;
  constructor(db: TransactionalSql) {this.db = db;}

  private remember(owner: string, state: Workspace, stamps: RecordStamp[]) {
    const previous = this.snapshots.get(owner);
    if (previous && previous.revision > state.revision) return;
    const json = JSON.stringify(state), bytes = (json.length + JSON.stringify(stamps).length) * 2;
    if (previous) {this.snapshotBytes -= previous.bytes; this.snapshots.delete(owner);}
    if (bytes > 16 * 1024 * 1024) return;
    while (this.snapshots.size >= 4 || this.snapshotBytes + bytes > 16 * 1024 * 1024) {
      const oldest = this.snapshots.keys().next().value!;
      this.snapshotBytes -= this.snapshots.get(oldest)!.bytes;
      this.snapshots.delete(oldest);
    }
    this.snapshots.set(owner, {revision: state.revision, json, stamps, bytes});
    this.snapshotBytes += bytes;
  }

  private owned<T>(owner: string, run: (tx: SqlTransaction) => Promise<T>) {
    return ownedTransaction(this.db, owner, run);
  }

  async readRevision(owner: string) {
    return this.owned(owner, async tx => {
      const {rows} = await tx.query<{revision: number}>('SELECT revision FROM orbit_runtime.workspaces WHERE owner=$1', [owner]);
      return rows[0]?.revision ?? null;
    });
  }

  async hasCaptureReceipt(owner:string,{digest,source}:CaptureFingerprint):Promise<boolean>{
    // The root, attempt and optional object proof share one read snapshot.
    const sourceProof=source?`AND EXISTS (
      SELECT 1 FROM orbit_runtime.private_objects source
      WHERE source.owner=w.owner AND source.object_key=attempt.data->>'codeKey'
        AND source.object_key=(w.owner::text||'/attempts/'||attempt.id||'-'||$5::text||'.txt')
        AND source.sha256=$5 AND octet_length(source.bytes)=$6
        AND encode(sha256(source.bytes),'hex')=$5
    )`:'';
    const parameters:unknown[]=[owner,captureReceiptKey,captureReceiptVersion,digest];
    if(source)parameters.push(source.digest,source.size);
    return this.owned(owner,async tx=>{
      const {rows}=await tx.query<{matched:boolean}>(`SELECT EXISTS (
        SELECT 1 FROM orbit_runtime.workspaces w
        JOIN orbit_runtime.records attempt ON attempt.owner=w.owner AND attempt.kind='attempts'
          AND attempt.id=w.metadata->$2::text->>'attemptId'
        WHERE w.owner=$1 AND w.metadata->$2::text @> jsonb_build_object(
          'version',$3::integer,'revision',w.revision,'digest',$4::text)
        ${sourceProof}
      ) AS matched`,parameters);
      return rows[0]?.matched===true;
    });
  }

  async hasDeviceGrant(owner:string,claims:DeviceGrantKey):Promise<boolean>{
    return this.owned(owner,async tx=>{
      const {rows}=await tx.query<{paired:boolean}>(`SELECT EXISTS (
        SELECT 1 FROM orbit_runtime.workspaces WHERE owner=$1
        AND metadata->'_extensionDevices' @> jsonb_build_array(
          jsonb_build_object('id',$2::text,'extensionId',$3::text,'expiresAt',$4::numeric)
        )
      ) AS paired`,[owner,claims.device,claims.extensionId,claims.expiresAt]);
      return rows[0]?.paired===true;
    });
  }

  async resetConversationContext(owner:string,input:ResetConversation):Promise<ResetContextResult>{
    for(let attempt=0;attempt<3;attempt++){
      try{
        const result=await this.owned(owner,async tx=>{
          const row=(await tx.query<NonNullable<Parameters<typeof checkConversationReset>[0]>>(
            `SELECT w.revision,w.metadata->'chatContextResets'->$2::text AS "contextReset",
              m.id AS "anchorId",m.data->>'conversationId' AS "conversationId",
              m.data->>'taskId' AS "taskId",m.data#>>'{context,problemUrl}' AS "problemUrl",
              w.metadata#>>'{activeCoachRequest,expiresAt}' AS "expiresAt",
              coalesce(w.metadata#>>'{activeCoachRequest,conversationId}',
                CASE WHEN j.data->>'kind'='coaching' THEN j.data#>>'{payload,conversationId}' END) AS "reservedConversationId"
            FROM orbit_runtime.workspaces w
            LEFT JOIN orbit_runtime.records m ON m.owner=w.owner AND m.kind='messages' AND m.id=$3
            LEFT JOIN orbit_runtime.records j ON j.owner=w.owner AND j.kind='jobs' AND j.id=w.metadata#>>'{activeCoachRequest,id}'
            WHERE w.owner=$1`,[owner,input.conversationId,input.anchorMessageId])).rows[0];
          const status=checkConversationReset(row,input);
          if(status)return status;
          const contextReset:ConversationReset={id:crypto.randomUUID(),at:new Date().toISOString(),requestId:input.requestId};
          const written=(await tx.query<{revision:number}>(`UPDATE orbit_runtime.workspaces
            SET revision=revision+1,updated_at=now(),metadata=jsonb_set(
             metadata||jsonb_build_object('revision',revision+1),'{chatContextResets}',
             coalesce(metadata->'chatContextResets','{}'::jsonb)||jsonb_build_object($3::text,$4::jsonb))
            WHERE owner=$1 AND revision=$2 RETURNING revision`,
            [owner,row.revision,input.conversationId,JSON.stringify(contextReset)])).rows[0];
          if(written)return {status:'saved' as const,revision:written.revision,contextReset};
        });
        if(result)return result;
      }catch(error){
        if(!['40001','55P03'].includes((error as {code?:string}).code||''))throw error;
      }
    }
    return {status:'busy'};
  }

  private async upsert(tx: SqlTransaction, owner: string, records: ReturnType<typeof splitWorkspace>['records']) {
    const values = Object.entries(records).flatMap(([kind, rows]) => rows.map(row => ({
      kind, id: row.id, position: row.position, data: JSON.parse(row.data),
    })));
    for (let i = 0; i < values.length; i += 100) {
      await tx.query(`INSERT INTO orbit_runtime.records AS stored (owner,kind,id,position,data,occurred_at)
        SELECT $1,kind,id,position,data,CASE WHEN kind IN ('attempts','messages','sessions','development')
          THEN coalesce(data->>'timestamp',data->>'startedAt')::timestamptz END FROM jsonb_to_recordset($2::jsonb)
          AS incoming(kind text,id text,position integer,data jsonb)
        ON CONFLICT (owner,kind,id) DO UPDATE SET
          position=excluded.position,data=excluded.data,occurred_at=excluded.occurred_at,version=stored.version+1,updated_at=now()
        WHERE stored.position IS DISTINCT FROM excluded.position OR stored.data IS DISTINCT FROM excluded.data`,
      [owner, JSON.stringify(values.slice(i, i + 100))]);
    }
  }

  async initialize(owner: string, state: Workspace) {
    revision.parse(state.revision);
    const {metadata, records} = splitWorkspace(state);
    return this.owned(owner, async tx => {
      const {rows} = await tx.query<{owner: string}>(`INSERT INTO orbit_runtime.workspaces(owner,revision,metadata)
        VALUES ($1,$2,$3::jsonb) ON CONFLICT(owner) DO NOTHING RETURNING owner`, [owner, state.revision, JSON.stringify(metadata)]);
      if (!rows.length) return false;
      await this.upsert(tx, owner, records);
      return true;
    });
  }

  async load(owner: string): Promise<Workspace | null> {
    return this.owned(owner, async tx => {
      const root = (await tx.query<Root>('SELECT revision,metadata FROM orbit_runtime.workspaces WHERE owner=$1', [owner])).rows[0];
      if (!root) return null;
      const cached = this.snapshots.get(owner);
      if (cached?.revision === root.revision) return JSON.parse(cached.json) as Workspace;
      type Change = Omit<StoredRecord,'data'> & {data:Record<string,unknown>|null; fingerprint:string; removed?:boolean};
      // Compare compact identities/stamps in Postgres. A content fingerprint also
      // catches a deleted/reinserted ID whose per-row version restarted at one.
      const rows = cached ? (await tx.query<Change>(`WITH known AS (
        SELECT kind,id,position,version,fingerprint FROM jsonb_to_recordset($2::jsonb)
          AS cached(kind text,id text,position integer,version integer,fingerprint text)
      ), current_records AS (
        SELECT kind,id,position,version,data,
          encode(sha256(convert_to(data::text,'UTF8')),'hex') AS fingerprint
        FROM orbit_runtime.records WHERE owner=$1
      )
      SELECT stored.kind,stored.id,stored.position,stored.version,
        CASE WHEN known.id IS NOT NULL AND stored.fingerprint=known.fingerprint THEN NULL::jsonb ELSE stored.data END AS data,
        stored.fingerprint,false AS removed
      FROM current_records stored LEFT JOIN known USING(kind,id)
      WHERE known.id IS NULL OR stored.version IS DISTINCT FROM known.version
        OR stored.position IS DISTINCT FROM known.position OR stored.fingerprint IS DISTINCT FROM known.fingerprint
      UNION ALL
      SELECT known.kind,known.id,known.position,known.version,NULL::jsonb,known.fingerprint,true AS removed
      FROM known WHERE NOT EXISTS (SELECT 1 FROM current_records stored WHERE stored.kind=known.kind AND stored.id=known.id)`,
      [owner,JSON.stringify(cached.stamps)])).rows : (await tx.query<Change>(`SELECT kind,id,position,version,data,
        encode(sha256(convert_to(data::text,'UTF8')),'hex') AS fingerprint
        FROM orbit_runtime.records WHERE owner=$1 ORDER BY kind,position`, [owner])).rows;
      const recordMap=new Map<string,{kind:Collection;row:RecordRow}>();
      const stamps=new Map<string,RecordStamp>();
      if(cached){
        const before=splitWorkspace(JSON.parse(cached.json) as Workspace).records;
        for(const kind of Object.keys(before) as Collection[])for(const row of before[kind])recordMap.set(recordKey(kind,row.id),{kind,row});
        for(const stamp of cached.stamps)stamps.set(recordKey(stamp.kind,stamp.id),stamp);
      }
      for(const row of rows){
        const key=recordKey(row.kind,row.id);
        if(row.removed){recordMap.delete(key);stamps.delete(key);}
        else{
          const data=row.data===null?recordMap.get(key)?.row.data:JSON.stringify(row.data);
          if(data===undefined)throw new Error('Changed workspace record is incomplete; retry the read.');
          recordMap.set(key,{kind:row.kind,row:{id:row.id,position:row.position,version:row.version,data}});
          stamps.set(key,{kind:row.kind,id:row.id,position:row.position,version:row.version,fingerprint:row.fingerprint});
        }
      }
      const records: Partial<Record<Collection, RecordRow[]>> = {};
      for(const {kind,row} of recordMap.values())(records[kind]??=[]).push(row);
      const state = joinWorkspace(root.metadata, records);
      state.revision = root.revision;
      this.remember(owner, state, [...stamps.values()]);
      return state;
    });
  }

  async commit(owner: string, state: Workspace, expected: number) {
    revision.parse(expected);
    const {metadata, records} = splitWorkspace(state);
    // The caller's serialized revision cannot override the optimistic version.
    metadata.revision = expected + 1;
    const receipt=takeCaptureReceipt(state,owner);
    if(receipt)metadata[captureReceiptKey]={...receipt,version:captureReceiptVersion,revision:expected+1};
    const cached=this.snapshots.get(owner);
    let nextStamps:RecordStamp[]=[];
    try {
      const committed = await this.owned(owner, async tx => {
        const fence=syncFence(state);if(fence)await lockSyncFence(tx,owner,fence);
        const restore = editingActivityRestore(state);
        if (restore) {
          // Capture and activity correction use the same root lock. A restore
          // therefore cannot miss a newly inserted day between check and write.
          const root = (await tx.query<{revision: number}>('SELECT revision FROM orbit_runtime.workspaces WHERE owner=$1 FOR UPDATE', [owner])).rows[0];
          if (!root || root.revision !== expected) return false;
          const current = (await tx.query<ActivityVersion>("SELECT day::text AS day,version FROM orbit_runtime.editing_activity WHERE owner=$1 ORDER BY day FOR UPDATE", [owner])).rows;
          const versions = new Map(restore.expected.map(row => [row.day, row.version]));
          if (current.length !== versions.size || current.some(row => versions.get(row.day) !== row.version)) return false;
        }
        const {rows} = await tx.query<{revision: number}>(`UPDATE orbit_runtime.workspaces
          SET revision=revision+1,metadata=$3::jsonb,updated_at=now()
          WHERE owner=$1 AND revision=$2 RETURNING revision`, [owner, expected, JSON.stringify(metadata)]);
        if (!rows.length) return false;
        // Compare JSON in Postgres under the root lock. Returning every stored
        // document here used megabytes of egress for even a one-field edit.
        const incoming = Object.entries(records).flatMap(([kind, rows]) => rows.map(row => ({
          kind, id: row.id, position: row.position, data: JSON.parse(row.data),
        })));
        const differences = (await tx.query<{kind: Collection; id: string; removed: boolean}>(`WITH incoming AS (
          SELECT kind,id,position,data FROM jsonb_to_recordset($2::jsonb)
            AS candidate(kind text,id text,position integer,data jsonb)
        ), stored AS (
          SELECT kind,id,position,data FROM orbit_runtime.records WHERE owner=$1
        )
        SELECT coalesce(stored.kind,incoming.kind) AS kind,coalesce(stored.id,incoming.id) AS id,
          incoming.id IS NULL AS removed
        FROM stored FULL JOIN incoming USING(kind,id)
        WHERE incoming.id IS NULL OR stored.id IS NULL
          OR stored.position IS DISTINCT FROM incoming.position OR stored.data IS DISTINCT FROM incoming.data`,
        [owner, JSON.stringify(incoming)])).rows;
        const key=(kind:string,id:string)=>kind+'\0'+id;
        const removed = differences.filter(row => row.removed).map(({kind,id}) => ({kind,id}));
        const changedKeys = new Set(differences.filter(row => !row.removed).map(row => key(row.kind,row.id)));
        const known=new Map(cached?.revision===expected?cached.stamps.map(stamp=>[key(stamp.kind,stamp.id),stamp]):[]);
        nextStamps=Object.entries(records).flatMap(([kind,rows])=>rows.map(row=>{
          const stamp=known.get(key(kind,row.id));
          // Changed/new rows have no trusted post-write stamp yet. Keep an
          // explicit unknown stamp so a later external deletion is still seen.
          return stamp&&!changedKeys.has(key(kind,row.id))?stamp:{kind:kind as Collection,id:row.id,position:row.position,version:0,fingerprint:''};
        }));
        for(let i=0;i<removed.length;i+=100)await tx.query(`DELETE FROM orbit_runtime.records WHERE owner=$1 AND (kind,id) IN
          (SELECT kind,id FROM jsonb_to_recordset($2::jsonb) AS removed(kind text,id text))`,[owner,JSON.stringify(removed.slice(i,i+100))]);
        const changed=Object.fromEntries(Object.entries(records).map(([kind,rows])=>[
          kind,rows.filter(row=>changedKeys.has(key(kind,row.id))),
        ])) as typeof records;
        await this.upsert(tx, owner, changed);
        if (restore) {
          await tx.query("UPDATE orbit_runtime.editing_activity SET seconds=0,intervals='[]',version=version+1 WHERE owner=$1", [owner]);
          for (const row of restore.rows) {
            await tx.query(`INSERT INTO orbit_runtime.editing_activity(owner,day,seconds,intervals)
              VALUES($1,$2,$3,$4::jsonb) ON CONFLICT(owner,day) DO UPDATE SET
              seconds=excluded.seconds,intervals=excluded.intervals,version=editing_activity.version+1`,
            [owner,row.day,row.seconds,JSON.stringify(row.intervals)]);
          }
        }
        const checkpoint=scheduledSyncCheckpoint(state);
        if(checkpoint){
          // Keep the existing due window and retry state. Only an observation
          // committed by this pass may reach its unfinished receipt.
          await tx.query(`INSERT INTO orbit_runtime.runtime_values AS previous(owner,name,data)
            VALUES($1,'worker-status',$2::jsonb) ON CONFLICT(owner,name) DO UPDATE SET data=
             CASE WHEN previous.data#>>'{scheduledRun,mode}'='full'
              AND previous.data#>>'{scheduledRun,startedAt}'=excluded.data#>>'{scheduledRun,startedAt}'
              AND previous.data#>>'{scheduledRun,finishedAt}' IS NOT NULL
             THEN jsonb_set(previous.data,'{scheduledRun,providers}',
              coalesce(previous.data#>'{scheduledRun,providers}','{}'::jsonb)||(excluded.data#>'{scheduledRun,providers}'))
             ELSE previous.data||(excluded.data-'nextRun'-'failures') END,updated_at=now()`,
            [owner,JSON.stringify(checkpoint)]);
        }
        return true;
      });
      // Publish only after COMMIT succeeds; callers and later reads cannot
      // mutate this copy. Other processes are detected by the next root read.
      if (committed) this.remember(owner, joinWorkspace(metadata, records), nextStamps);
      return committed;
    } catch (error) {
      // A concurrent transaction can invalidate a repeatable-read snapshot.
      if (['40001','55P03'].includes((error as {code?: string}).code||'')) return false;
      throw error;
    }
  }

  async editingActivityRows(owner: string): Promise<EditingActivityRow[]> {
    return this.owned(owner, async tx => (await tx.query<EditingActivityRow>(
      'SELECT day::text AS day,seconds,intervals FROM orbit_runtime.editing_activity WHERE owner=$1 ORDER BY day', [owner])).rows);
  }
  async editingActivityVersions(owner: string): Promise<ActivityVersion[]> {
    return this.owned(owner, async tx => (await tx.query<ActivityVersion>(
      'SELECT day::text AS day,version FROM orbit_runtime.editing_activity WHERE owner=$1 ORDER BY day', [owner])).rows);
  }

  async history(owner: string, kind: z.infer<typeof historyKind>, options: {limit?: number; before?: {at: string; id: string}} = {}) {
    historyKind.parse(kind);
    const page = z.object({limit: z.number().int().min(1).max(200).default(50), before: z.object({at: z.string().datetime({offset: true}), id: z.string().min(1).max(2000)}).optional()}).parse(options);
    return this.owned(owner, async tx => {
      const args: unknown[] = [owner, kind, page.limit + 1];
      let cursor = '';
      if (page.before) {args.push(page.before.at, page.before.id); cursor = 'AND (occurred_at,id) < ($4::timestamptz,$5)';}
      const {rows} = await tx.query<StoredRecord & {at: string | Date}>(`SELECT kind,id,position,version,data,occurred_at AS at
        FROM orbit_runtime.records WHERE owner=$1 AND kind=$2 AND occurred_at IS NOT NULL ${cursor}
        ORDER BY occurred_at DESC,id DESC LIMIT $3`, args);
      const records = rows.slice(0, page.limit), last = records.at(-1);
      return {records: records.map(row => row.data), next: rows.length > page.limit && last ? {at: new Date(last.at).toISOString(), id: last.id} : null};
    });
  }
}

// Keep the schema's permitted kinds aligned with the domain collection boundary.
export const postgresCollectionKinds = Object.keys(collections);
