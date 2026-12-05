import type {Workspace} from '../domain/types';
const fences=new WeakMap<Workspace,string>();
export class SyncLeaseLost extends Error {constructor(){super('Background ownership expired. Saved progress is safe; another run will continue.');}}
export function stageSyncFence(state:Workspace,token:string) {fences.set(state,token);}
export function syncFence(state:Workspace) {return fences.get(state);}
