import {collections,changedRecords,splitWorkspace,joinWorkspace,type Collection,type RecordRow} from './records.ts';
import type {Workspace} from '../domain/types';
// The domain does not depend on D1: a Postgres implementation can satisfy this boundary.
export interface WorkspaceRepository {load(owner:string):Promise<Workspace|null>;commit(owner:string,state:Workspace,expected:number):Promise<boolean>;}
const snapshots=new WeakMap<Workspace,Record<Collection,RecordRow[]>>();
const keys=Object.keys(collections) as Collection[];
function chunks<T>(items:T[],limit=100){const result:T[][]=[];for(let i=0;i<items.length;i+=limit)result.push(items.slice(i,i+limit));return result;}
export class D1WorkspaceRepository implements WorkspaceRepository {
 private db:D1Database;
 constructor(db:D1Database){this.db=db;}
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
 async commit(owner:string,state:Workspace,expected:number){let before=snapshots.get(state);if(!before){const stored=await this.load(owner);if(!stored||stored.revision!==expected)return false;before=snapshots.get(stored)!;}const token=crypto.randomUUID(),at=new Date().toISOString(),{metadata,records}=splitWorkspace(state);const statements=[this.db.prepare('UPDATE workspaces SET data=?,revision=?,write_token=?,updated_at=? WHERE owner=? AND revision=? AND storage_version=2 RETURNING revision').bind(JSON.stringify(metadata),expected+1,token,at,owner,expected)];
  for(const kind of keys){const change=changedRecords(before[kind],records[kind]);if(change.deletes.length)statements.push(this.db.prepare(`DELETE FROM ${collections[kind]} WHERE owner=? AND id IN (SELECT value FROM json_each(?)) AND EXISTS(SELECT 1 FROM workspaces WHERE owner=? AND write_token=?)`).bind(owner,JSON.stringify(change.deletes),owner,token));for(const rows of chunks(change.upserts))statements.push(this.upsert(owner,token,kind,rows,at));}
  // Unique write token gates every child operation if the optimistic root update loses a race.
  // Constraint failures roll back the root, progress records and outbox together.
  const result=await this.db.batch(statements);if(!result[0].results.length)return false;snapshots.set(state,records);return true;
 }
}
