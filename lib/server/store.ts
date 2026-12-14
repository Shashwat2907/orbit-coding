export {environment} from '@/lib/server/runtime';
import {workspaceRepository} from '@/lib/server/storage-services';
export {snapshot,readCode,probeCaptureReceipt} from '@/lib/server/storage-services';
import type {Workspace} from '../domain/types';
import {stageSyncFence} from './sync-fence';
import {indexWorkspace} from '../domain/search';
import {deriveInsights} from '../domain/review';
import {initialWorkspace} from '@/lib/server/initial-workspace';
export {initialWorkspace} from '@/lib/server/initial-workspace';
import {retireSheets} from '../domain/retired-integrations';
import {enrichCompanies} from '../domain/company-tags';
import type {DeviceGrantKey} from './storage-types';
import type {ScheduledCheckpoint} from './scheduled-import-receipt';

const repository=workspaceRepository;
export async function readRevision(owner:string){return repository().readRevision(owner);}
export async function hasDeviceGrant(owner:string,claims:DeviceGrantKey){return repository().hasDeviceGrant(owner,claims);}
export async function load(owner:string){const repo=repository();let state=await repo.load(owner);if(!state){const s=initialWorkspace();s.insights=deriveInsights(s);indexWorkspace(s);await repo.initialize(owner,s);state=await repo.load(owner);}if(!state)throw new Error('Workspace initialization failed.');if(!state.identity)state.identity=initialWorkspace().identity;retireSheets(state);enrichCompanies(state.problems);return state;}
export class Conflict extends Error{}
export async function save(owner:string,s:Workspace,expected:number,action:string,leaseToken?:string,checkpoint?:ScheduledCheckpoint){retireSheets(s);delete s._credentials?.GEMINI_API_KEY;if(leaseToken)stageSyncFence(s,leaseToken,checkpoint);s.revision=expected+1;s.insights=deriveInsights(s);indexWorkspace(s);s.audit.push({id:crypto.randomUUID(),at:new Date().toISOString(),action});s.audit=s.audit.slice(-200);const committed=await repository().commit(owner,s,expected);if(!committed)throw new Conflict('This record changed on another device. Refresh and retry.');return s;}
