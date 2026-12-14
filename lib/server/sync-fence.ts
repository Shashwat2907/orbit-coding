import type {Workspace} from '../domain/types';
import type {ScheduledCheckpoint} from './scheduled-import-receipt.ts';
const fences=new WeakMap<Workspace,{token:string;checkpoint?:ScheduledCheckpoint}>();
export class SyncLeaseLost extends Error {constructor(){super('Background ownership expired. Saved progress is safe; another run will continue.');}}
export function stageSyncFence(state:Workspace,token:string,checkpoint?:ScheduledCheckpoint) {fences.set(state,{token,checkpoint});}
export function syncFence(state:Workspace) {return fences.get(state)?.token;}
export function scheduledSyncCheckpoint(state:Workspace) {return fences.get(state)?.checkpoint;}
