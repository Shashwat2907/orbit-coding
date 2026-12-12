import {collections,changedRecords,splitWorkspace,joinWorkspace,type Collection,type RecordRow} from './records.ts';
import {checkConversationReset,type ResetContextResult,type ResetConversation,type ConversationReset} from '../domain/conversation-context.ts';
import type {Workspace} from '../domain/types';
import {syncFence} from './sync-fence.ts';
import {editingActivityRestore} from './editing-restore.ts';
import type {DeviceGrantKey} from './storage-types.ts';
export {stageEditingActivityRestore,type EditingActivityRow} from './editing-restore.ts';
// The domain does not depend on D1: a Postgres implementation can satisfy this boundary.
export interface WorkspaceRepository {load(owner:string):Promise<Workspace|null>;commit(owner:string,state:Workspace,expected:number):Promise<boolean>;}
const snapshots=new WeakMap<Workspace,Record<Collection,RecordRow[]>>();
const keys=Object.keys(collections) as Collection[];
function chunks<T>(items:T[],limit=100){const result:T[][]=[];for(let i=0;i<items.length;i+=limit)result.push(items.slice(i,i+limit));return result;}
export class D1WorkspaceRepository implements WorkspaceRepository {
 private db:D1Database;
 constructor(db:D1Database){this.db=db;}
 async readRevision(owner:string){const row=await this.db.prepare('SELECT revision FROM workspaces WHERE owner=?').bind(owner).first<{revision:number}>();return row?.revision??null;}
 async hasDeviceGrant(owner:string,claims:DeviceGrantKey):Promise<boolean>{
  const row=await this.db.prepare(`SELECT EXISTS (
    SELECT 1 FROM workspaces w,json_each(CASE WHEN json_valid(w.data) THEN w.data END,'$._extensionDevices') pairing
    WHERE w.owner=? AND typeof(pairing.key)='integer' AND CASE WHEN pairing.type='object' THEN
      json_type(pairing.value,'$.id')='text' AND json_extract(pairing.value,'$.id')=?
      AND json_type(pairing.value,'$.extensionId')='text' AND json_extract(pairing.value,'$.extensionId')=?
      AND json_type(pairing.value,'$.expiresAt') IN ('integer','real') AND json_extract(pairing.value,'$.expiresAt')=?
    END
  ) AS paired`).bind(owner,claims.device,claims.extensionId,claims.expiresAt).first<{paired:number}>();
  return row?.paired===1;
 }
 async resetConversationContext(owner:string,input:ResetConversation):Promise<ResetContextResult>{
  type Row=Omit<NonNullable<Parameters<typeof checkConversationReset>[0]>,'contextReset'>&{contextReset:string|null;storage_version:number};
  for(let attempt=0;attempt<3;attempt++){
   const row=await this.db.prepare(`WITH root AS (
     SELECT revision,data,storage_version,
       json_extract(data,'$.activeCoachRequest.id') AS job_id
     FROM workspaces WHERE owner=?
    ), anchor AS (
     SELECT id,data FROM coaching_messages WHERE owner=? AND id=? AND (SELECT storage_version FROM root)=2
     UNION ALL
     SELECT json_extract(m.value,'$.id'),m.value FROM root,json_each(root.data,'$.messages') m
      WHERE root.storage_version=1 AND json_extract(m.value,'$.id')=?
    ), reservation AS (
     SELECT data FROM sync_jobs WHERE owner=? AND id=(SELECT job_id FROM root) AND (SELECT storage_version FROM root)=2
     UNION ALL
     SELECT j.value FROM root,json_each(root.data,'$.jobs') j
      WHERE root.storage_version=1 AND json_extract(j.value,'$.id')=root.job_id
    )
    SELECT root.revision,root.storage_version,
      (SELECT value FROM json_each(root.data,'$.chatContextResets') WHERE key=?) AS contextReset,
      anchor.id AS anchorId,json_extract(anchor.data,'$.conversationId') AS conversationId,
      json_extract(anchor.data,'$.taskId') AS taskId,json_extract(anchor.data,'$.context.problemUrl') AS problemUrl,
      json_extract(root.data,'$.activeCoachRequest.expiresAt') AS expiresAt,
      coalesce(json_extract(root.data,'$.activeCoachRequest.conversationId'),
        CASE WHEN json_extract(reservation.data,'$.kind')='coaching' THEN json_extract(reservation.data,'$.payload.conversationId') END) AS reservedConversationId
    FROM root LEFT JOIN anchor ON true LEFT JOIN reservation ON true`).bind(owner,owner,input.anchorMessageId,input.anchorMessageId,owner,input.conversationId).first<Row>();
   const result=checkConversationReset(row?{...row,contextReset:row.contextReset?JSON.parse(row.contextReset):null}:undefined,input);
   if(result)return result;
   const contextReset:ConversationReset={id:crypto.randomUUID(),at:new Date().toISOString(),requestId:input.requestId};
   const revision=row!.revision+1;
   const patch=JSON.stringify({revision,chatContextResets:{[input.conversationId]:contextReset}});
   const saved=await this.db.prepare(`UPDATE workspaces SET data=json_patch(data,?),revision=?,updated_at=?,write_token=?
    WHERE owner=? AND revision=? AND storage_version=? RETURNING revision`)
    .bind(patch,revision,contextReset.at,crypto.randomUUID(),owner,row!.revision,row!.storage_version).first<{revision:number}>();
   if(saved)return {status:'saved',revision:saved.revision,contextReset};
  }
  return {status:'busy'};
 }
 private upsert(owner:string,token:string,kind:Collection,rows:RecordRow[],at:string){return this.db.prepare(`INSERT INTO ${collections[kind]} (owner,id,version,position,data,updated_at) SELECT ?, json_extract(value,'$.id'),1,json_extract(value,'$.position'),json_extract(value,'$.data'),? FROM json_each(?) WHERE EXISTS(SELECT 1 FROM workspaces WHERE owner=? AND write_token=?) ON CONFLICT(owner,id) DO UPDATE SET data=excluded.data,position=excluded.position,version=${collections[kind]}.version+1,updated_at=excluded.updated_at`).bind(owner,at,JSON.stringify(rows),owner,token);}
 async initialize(owner:string,state:Workspace){const token=crypto.randomUUID(),at=new Date().toISOString(),{metadata,records}=splitWorkspace(state);const statements=[this.db.prepare('INSERT INTO workspaces (owner,revision,data,updated_at,storage_version,write_token) VALUES (?,?,?,?,2,?) ON CONFLICT(owner) DO NOTHING').bind(owner,state.revision,JSON.stringify(metadata),at,token)];for(const kind of keys)for(const rows of chunks(records[kind]))statements.push(this.upsert(owner,token,kind,rows,at));await this.db.batch(statements);}
 async load(owner:string):Promise<Workspace|null>{
  // Batch reads are one consistent transaction; collections cannot straddle a concurrent commit.
  const results=await this.db.batch([this.db.prepare('SELECT revision,data,storage_version FROM workspaces WHERE owner=?').bind(owner),...keys.map(kind=>this.db.prepare(`SELECT id,data,position,version FROM ${collections[kind]} WHERE owner=? ORDER BY position`).bind(owner))]);
  const row=results[0].results[0] as {revision:number;data:string;storage_version:number}|undefined;if(!row)return null;
  if(row.storage_version===1){const old=JSON.parse(row.data) as Workspace;await this.migrate(owner,old,row.revision);return this.load(owner);}
  const records={} as Record<Collection,RecordRow[]>;keys.forEach((kind,i)=>records[kind]=results[i+1].results as unknown as RecordRow[]);const state=joinWorkspace(JSON.parse(row.data),records);state.revision=row.revision;snapshots.set(state,records);return state;
 }
 private async migrate(owner:string,state:Workspace,revision:number){const token=crypto.randomUUID(),at=new Date().toISOString(),{metadata,records}=splitWorkspace(state);const statements=[this.db.prepare('UPDATE workspaces SET data=?,storage_version=2,write_token=?,updated_at=? WHERE owner=? AND revision=? AND storage_version=1').bind(JSON.stringify(metadata),token,at,owner,revision)];for(const kind of keys)for(const rows of chunks(records[kind]))statements.push(this.upsert(owner,token,kind,rows,at));await this.db.batch(statements);}
 async commit(owner:string,state:Workspace,expected:number){let before=snapshots.get(state);if(!before){const stored=await this.load(owner);if(!stored||stored.revision!==expected)return false;before=snapshots.get(stored)!;}const token=crypto.randomUUID(),at=new Date().toISOString(),{metadata,records}=splitWorkspace(state);const restore=editingActivityRestore(state),guard=restore?" AND (SELECT COUNT(*) FROM editing_activity WHERE owner=?)=json_array_length(?) AND NOT EXISTS(SELECT 1 FROM editing_activity a WHERE a.owner=? AND NOT EXISTS(SELECT 1 FROM json_each(?) e WHERE json_extract(e.value,'$.day')=a.day AND json_extract(e.value,'$.version')=a.version))":"";
  const fence=syncFence(state),fenceGuard=fence?" AND EXISTS(SELECT 1 FROM sync_leases WHERE owner=? AND token=? AND expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now'))":"";
  const args:unknown[]=[JSON.stringify(metadata),expected+1,token,at,owner,expected];if(restore)args.push(owner,JSON.stringify(restore.expected),owner,JSON.stringify(restore.expected));if(fence)args.push(owner,fence);
  const statements=[this.db.prepare('UPDATE workspaces SET data=?,revision=?,write_token=?,updated_at=? WHERE owner=? AND revision=? AND storage_version=2'+guard+fenceGuard+' RETURNING revision').bind(...args)];
  if(restore){statements.push(this.db.prepare("UPDATE editing_activity SET seconds=0,intervals='[]',version=version+1 WHERE owner=? AND EXISTS(SELECT 1 FROM workspaces WHERE owner=? AND write_token=?)").bind(owner,owner,token));for(const rows of chunks(restore.rows))statements.push(this.db.prepare("INSERT INTO editing_activity(owner,day,seconds,intervals,version) SELECT ?,json_extract(value,'$.day'),json_extract(value,'$.seconds'),json_extract(value,'$.intervals'),1 FROM json_each(?) WHERE EXISTS(SELECT 1 FROM workspaces WHERE owner=? AND write_token=?) ON CONFLICT(owner,day) DO UPDATE SET seconds=excluded.seconds,intervals=excluded.intervals,version=editing_activity.version+1").bind(owner,JSON.stringify(rows),owner,token));}
  for(const kind of keys){const change=changedRecords(before[kind],records[kind]);if(change.deletes.length)statements.push(this.db.prepare(`DELETE FROM ${collections[kind]} WHERE owner=? AND id IN (SELECT value FROM json_each(?)) AND EXISTS(SELECT 1 FROM workspaces WHERE owner=? AND write_token=?)`).bind(owner,JSON.stringify(change.deletes),owner,token));for(const rows of chunks(change.upserts))statements.push(this.upsert(owner,token,kind,rows,at));}
  // Unique write token gates every child operation if the optimistic root update loses a race.
  // Constraint failures roll back the root, progress records and outbox together.
  const result=await this.db.batch(statements);if(!result[0].results.length)return false;snapshots.set(state,records);return true;
 }
}
