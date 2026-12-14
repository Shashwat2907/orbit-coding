import {postgresSyncPreflight,type SyncPreflightOptions} from './postgres-sync-preflight.ts';
import {environment} from './runtime-node.ts';
import {createPostgresConnection} from './postgres-connection.ts';
import {PostgresWorkspaceRepository} from './postgres-repository.ts';
import {privateObjectsFromEnvironment} from './private-objects.ts';
import {PostgresStorageServices} from './postgres-storage.ts';
import {PostgresSyncLeases} from './postgres-sync-leases.ts';
import {PostgresRuntimeValues} from './postgres-runtime-values.ts';
import type {HistoryKind, HistoryOptions,RuntimeValueKey} from './storage-types.ts';
import {z} from 'zod';
import {captureFingerprint} from './capture-receipt.ts';

// Lazy initialization keeps build/sign-in available before data migration. There
// is no legacy fallback: authenticated data requests fail until setup is complete.
let connection: ReturnType<typeof createPostgresConnection> | undefined;
let objects: ReturnType<typeof privateObjectsFromEnvironment> | undefined;
let repository: PostgresWorkspaceRepository | undefined;
export function postgresConnection() {return connection ??= createPostgresConnection(environment());}
export function databaseTransferStatus(owner:string,includeBreakdown=false){return postgresConnection().transferStatus(requiredOwner(owner),includeBreakdown);}
export function privateObjects() {return objects ??= privateObjectsFromEnvironment(environment(),postgresConnection());}
export function workspaceRepository() {return repository ??= new PostgresWorkspaceRepository(postgresConnection());}
export async function probeCaptureReceipt(owner:string,input:Record<string,unknown>&{code?:string}){
  if(input.code!==undefined&&environment().ORBIT_OBJECT_STORAGE!=='postgres')return null;
  const fingerprint=await captureFingerprint(input);
  return {fingerprint,matched:await workspaceRepository().hasCaptureReceipt(owner,fingerprint)};
}
export function acquireLease(owner:string) {return new PostgresSyncLeases(postgresConnection()).acquire(owner);}
export function renewLease(owner:string,token:string) {return new PostgresSyncLeases(postgresConnection()).renew(owner,token);}
export function releaseLease(owner:string,token:string) {return new PostgresSyncLeases(postgresConnection()).release(owner,token);}
function requiredOwner(owner:string|null) {if(!owner)throw new Error('Private service authorization is required.');return z.string().guid().parse(owner);}
export function readRuntimeValue(owner:string|null,key:RuntimeValueKey) {const verified=requiredOwner(owner);return new PostgresRuntimeValues(postgresConnection()).read(verified,key);}
export function writeRuntimeValue(owner:string|null,key:RuntimeValueKey,value:unknown,token?:string) {const verified=requiredOwner(owner);return new PostgresRuntimeValues(postgresConnection()).write(verified,key,value,token);}
export async function jobOwners(owner:string|null) {
  const verified=requiredOwner(owner);
  if(await workspaceRepository().readRevision(verified)===null)throw new Error('Open your workspace before running background jobs.');
  return [{owner:verified}];
}
function services() {return new PostgresStorageServices(postgresConnection(), privateObjects());}
export async function snapshot(owner: string, id: string, code: string) {return services().snapshot(owner, id, code);}
export async function readCode(owner: string, key?: string) {if (!key) return ''; return services().readCode(owner, key);}
export async function editingActivityRows(owner: string) {return workspaceRepository().editingActivityRows(owner);}
export async function editingActivityVersions(owner: string) {return workspaceRepository().editingActivityVersions(owner);}
export async function readHistory(owner: string, kind: HistoryKind, options: HistoryOptions) {
  const result = await workspaceRepository().history(owner, kind, options);
  return {...result, next: result.next ? result.next.at+'|'+result.next.id : null};
}

export async function closeStorage() {await connection?.close();connection=undefined;objects=undefined;repository=undefined;}

export function syncPreflight(owner:string,options?:SyncPreflightOptions){return postgresSyncPreflight(postgresConnection(),requiredOwner(owner),undefined,options);}

export function recordSyncCheckpoint(owner:string,value:Record<string,unknown>,token:string){return writeRuntimeValue(requiredOwner(owner),'last-sync',value,token);}
