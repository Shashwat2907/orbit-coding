// Legacy preview storage. Native Next replaces this entire module at build time.
import {environment} from './runtime';
import {D1WorkspaceRepository} from './record-repository';
import type {EditingActivityRow, ActivityVersion} from './editing-restore';
import type {HistoryKind, HistoryOptions,RuntimeValueKey} from './storage-types.ts';
import type {CaptureFingerprint} from './capture-receipt.ts';
import {MissingCodeError} from './code-unavailable.ts';
import {databaseUsage} from '../domain/database-usage.ts';
import type {SyncPreflight,SyncPreflightOptions} from './postgres-sync-preflight';
export async function databaseTransferStatus(owner:string,includeBreakdown?:boolean){void includeBreakdown;if(!owner)throw new Error('A workspace is required.');return databaseUsage({enabled:false,budgetBytes:1_000_000_000},null);}

function database() {const db = environment().DB; if (!db) throw new Error('Structured storage is unavailable.'); return db;}
export function workspaceRepository() {return new D1WorkspaceRepository(database());}
export async function probeCaptureReceipt(_owner:string,_input:Record<string,unknown>&{code?:string}):Promise<{matched:boolean;fingerprint:CaptureFingerprint}|null>{
  void _owner;void _input;return null;
}
export async function acquireLease(owner:string) {
  const token=crypto.randomUUID(),now=new Date().toISOString(),expires=new Date(Date.now()+600000).toISOString();
  const result=await database().prepare('INSERT INTO sync_leases(owner,token,expires_at) VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET token=excluded.token,expires_at=excluded.expires_at WHERE sync_leases.expires_at<=? RETURNING token').bind(owner,token,expires,now).all();
  return result.results.length?token:null;
}
export async function renewLease(owner:string,token:string) {
  const now=new Date().toISOString(),expires=new Date(Date.now()+600000).toISOString();
  return (await database().prepare('UPDATE sync_leases SET expires_at=? WHERE owner=? AND token=? AND expires_at>? RETURNING token').bind(expires,owner,token,now).all()).results.length===1;
}
export async function releaseLease(owner:string,token:string) {await database().prepare('DELETE FROM sync_leases WHERE owner=? AND token=?').bind(owner,token).run();}
function runtimeKey(owner:string|null,key:RuntimeValueKey) {
  if(key==='speech-model'){if(!owner)throw new Error('A workspace is required.');return owner+'/cache/speech-model.json';}
  return '__service__/'+key+'.json';
}
export async function readRuntimeValue(owner:string|null,key:RuntimeValueKey) {
  const value=await environment().BUCKET?.get(runtimeKey(owner,key));return value?JSON.parse(await value.text()):null;
}
export async function writeRuntimeValue(owner:string|null,key:RuntimeValueKey,value:unknown) {
  const bucket=environment().BUCKET;if(!bucket)throw new Error('Runtime status storage is unavailable.');
  await bucket.put(runtimeKey(owner,key),JSON.stringify(value),{httpMetadata:{contentType:'application/json'}});
}
export async function jobOwners(owner:string|null) {
  if(owner)return (await database().prepare('SELECT owner FROM workspaces WHERE owner=?').bind(owner).all<{owner:string}>()).results;
  return (await database().prepare('SELECT owner FROM workspaces').all<{owner:string}>()).results;
}
export async function snapshot(owner: string, id: string, code: string) {
  const bucket = environment().BUCKET;
  if (!bucket) throw new Error('Code storage is unavailable. Please retry after storage is restored.');
  const key = `${owner}/attempts/${id}.txt`;
  await bucket.put(key, code, {httpMetadata: {contentType: 'text/plain'}});
  return key;
}
export async function readCode(owner: string, key?: string) {
  if (!key) return '';
  if (!key.startsWith(owner+'/')) throw new Error('Code access denied.');
  const bucket=environment().BUCKET;
  if(!bucket)throw new Error('Code storage is unavailable. Please retry after storage is restored.');
  const object=await bucket.get(key);
  if(!object)throw new MissingCodeError();
  return object.text();
}
export async function editingActivityRows(owner: string): Promise<EditingActivityRow[]> {
  const {results} = await database().prepare('SELECT day,seconds,intervals FROM editing_activity WHERE owner=? ORDER BY day').bind(owner).all<{day: string; seconds: number; intervals: string}>();
  return results.map(row => ({...row, intervals: JSON.parse(row.intervals)}));
}
export async function editingActivityVersions(owner: string): Promise<ActivityVersion[]> {
  return (await database().prepare('SELECT day,version FROM editing_activity WHERE owner=? ORDER BY day').bind(owner).all<ActivityVersion>()).results;
}
export async function readHistory(owner: string, kind: HistoryKind, options: HistoryOptions) {
  const tables = {attempts: 'attempts', messages: 'coaching_messages', sessions: 'sessions', development: 'development_changes'} as const;
  const field = kind === 'sessions' ? "json_extract(data,'$.startedAt')" : "json_extract(data,'$.timestamp')";
  const args = options.before ? [owner, options.before.at, options.before.at, options.before.id, options.limit+1] : [owner, options.limit+1];
  const result = await database().prepare(`SELECT data,${field} AS timestamp,id FROM ${tables[kind]} WHERE owner=?
    ${options.before ? `AND (${field} < ? OR (${field}=? AND id<?))` : ''} ORDER BY ${field} DESC,id DESC LIMIT ?`)
    .bind(...args).all<{data: string; timestamp: string; id: string}>();
  const rows = result.results.slice(0, options.limit), last = rows.at(-1);
  return {records: rows.map(row => JSON.parse(row.data)), next: result.results.length>options.limit && last ? last.timestamp+'|'+last.id : null};
}

// Legacy/local storage keeps its existing full-pass behavior.
export async function syncPreflight(owner:string,options?:SyncPreflightOptions):Promise<SyncPreflight|null>{void owner;void options;return null;}

export async function recordSyncCheckpoint(owner:string,value:Record<string,unknown>,token:string):Promise<void>{void owner;void value;void token;throw new Error('Sync checkpoints require the independent database.');}
