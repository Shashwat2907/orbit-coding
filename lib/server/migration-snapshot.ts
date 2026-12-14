import {createHash} from 'node:crypto';
import {z} from 'zod';
import {collections} from './records.ts';
import {captureReceiptKey} from './capture-receipt.ts';
import {ownedObjectKey} from './private-objects.ts';

const id=z.string().min(1).max(2048),integer=z.number().int().min(0).max(2147483647);
const timestamp=z.preprocess(value=>{if(typeof value!=='string')return value;try{return migrationTimestamp(value);}catch{return value;}},z.string().datetime({offset:true})),json=z.record(z.string(),z.unknown());
const schema=z.object({
  format:z.literal('orbit-owned-snapshot'),version:z.literal(1),backend:z.enum(['d1','postgres']),owner:id,
  root:z.object({revision:integer.min(1),metadata:json,updatedAt:timestamp}).strict(),
  records:z.array(z.object({kind:z.string().refine(kind=>Object.hasOwn(collections,kind)),id,version:integer.min(1),
    position:integer,data:json,occurredAt:timestamp.nullable(),updatedAt:timestamp}).strict()),
  events:z.array(z.object({id:z.string().guid(),deviceId:z.string().guid(),episodeId:z.string().guid(),sequence:integer,
    problemIdentity:id,problemUrl:z.string().nullable(),provider:z.string().nullable(),occurredAt:timestamp,
    activeMs:integer.max(5000),engagedMs:integer.max(5000).nullable(),kind:z.enum(['checkpoint','edit','focus','idle','submission_marker']),
    objectKey:id,contentHash:z.string().regex(/^[a-f0-9]{64}$/),expiresAt:timestamp}).strict()),
  activity:z.array(z.object({day:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),version:integer.min(1),seconds:integer.max(86400),
    intervals:z.array(z.tuple([z.number().int().safe(),z.number().int().safe()]))}).strict()),
  deletions:z.array(z.object({objectKey:id,queuedAt:timestamp}).strict()),
  deletedEpisodes:z.array(z.object({episodeId:z.string().guid(),deletedAt:timestamp}).strict()),
  runtime:z.array(z.object({name:z.enum(['speech-model','last-sync','last-reminders','worker-status']),data:json,updatedAt:timestamp}).strict()),
  operational:z.object({leases:z.array(z.object({token:id,expiresAt:timestamp}).strict()),
    legacy:z.object({storageVersion:z.literal(2),writeToken:z.string().nullable()}).strict().nullable()}).strict(),
}).strict();
export type MigrationSnapshot=z.infer<typeof schema>;
export function digest(bytes:string|Uint8Array) {return createHash('sha256').update(bytes).digest('hex');}
/** Preserve Postgres microseconds while normalizing offsets and legacy millisecond dates. */
export function migrationTimestamp(value:string|Date) {
  const raw=value instanceof Date?value.toISOString():value,date=new Date(raw);
  const match=raw.match(/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.(\d{1,6}))?(?:Z|[+-]\d{2}(?::?\d{2})?)$/);
  if(!match||!Number.isFinite(date.getTime()))throw new Error('Invalid migration timestamp.');
  const fraction=match[1]||'';
  return date.toISOString().slice(0,19)+'.'+fraction.padEnd(6,'0')+'Z';
}
/** Key order is immaterial in JSONB; array order and all values remain significant. */
export function canonical(value:unknown):string {
  if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
  if(value&&typeof value==='object')return '{'+Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([key,item])=>JSON.stringify(key)+':'+canonical(item)).join(',')+'}';
  const text=JSON.stringify(value);if(text===undefined)throw new Error('Unsupported archive value.');return text;
}
export function validateSnapshot(input:unknown):MigrationSnapshot {
  // Never return parser errors containing private records or keys to a CLI caller.
  const result=schema.safeParse(input);if(!result.success)throw new Error('Unsupported or invalid migration snapshot.');
  const s=result.data;
  // A local retry acknowledgement cannot survive archive export or restore.
  delete s.root.metadata[captureReceiptKey];
  s.root.updatedAt=migrationTimestamp(s.root.updatedAt);for(const row of s.records)row.updatedAt=migrationTimestamp(row.updatedAt);
  for(const row of s.events){row.occurredAt=migrationTimestamp(row.occurredAt);row.expiresAt=migrationTimestamp(row.expiresAt);}
  for(const row of s.deletions)row.queuedAt=migrationTimestamp(row.queuedAt);
  for(const row of s.deletedEpisodes)row.deletedAt=migrationTimestamp(row.deletedAt);
  for(const row of s.runtime)row.updatedAt=migrationTimestamp(row.updatedAt);
  for(const row of s.operational.leases)row.expiresAt=migrationTimestamp(row.expiresAt);
  if(/[/\\\u0000-\u001f]/.test(s.owner))throw new Error('Invalid source owner.');
  const unique=(values:string[])=>new Set(values).size===values.length;
  if(!unique(s.records.map(row=>row.kind+'\0'+row.id))||!unique(s.events.map(row=>row.id))
    ||!unique(s.events.map(row=>row.deviceId+'\0'+row.episodeId+'\0'+row.sequence))||!unique(s.activity.map(row=>row.day))
    ||!unique(s.deletions.map(row=>row.objectKey))||!unique(s.deletedEpisodes.map(row=>row.episodeId))||!unique(s.runtime.map(row=>row.name))
    ||s.events.some(row=>row.engagedMs!==null&&row.engagedMs<row.activeMs))throw new Error('Conflicting migration rows.');
  if(s.activity.some(row=>new Date(row.day+'T00:00:00Z').toISOString().slice(0,10)!==row.day||row.intervals.some(([a,b])=>a>b)))throw new Error('Invalid activity day or interval.');
  s.records.sort((a,b)=>a.kind.localeCompare(b.kind)||a.id.localeCompare(b.id));s.events.sort((a,b)=>a.id.localeCompare(b.id));
  s.activity.sort((a,b)=>a.day.localeCompare(b.day));s.deletions.sort((a,b)=>a.objectKey.localeCompare(b.objectKey));
  s.deletedEpisodes.sort((a,b)=>a.episodeId.localeCompare(b.episodeId));s.runtime.sort((a,b)=>a.name.localeCompare(b.name));
  for(const event of s.events)if(s.deletedEpisodes.some(row=>row.episodeId===event.episodeId))throw new Error('Deleted episode still has replay rows.');
  referencedObjects(s);return s;
}

// Sanitize new exports and destinations after validating an older archive's original digest.
export function withoutSavedGemini(snapshot:MigrationSnapshot):MigrationSnapshot {
 const metadata={...snapshot.root.metadata},sealed=metadata._credentials;
 if(sealed&&typeof sealed==='object'&&!Array.isArray(sealed)){
  const credentials={...sealed} as Record<string,unknown>;
  delete credentials.GEMINI_API_KEY;
  metadata._credentials=credentials;
 }
 return {...snapshot,root:{...snapshot.root,metadata},runtime:snapshot.runtime.filter(row=>row.name!=='speech-model')};
}

const referenceFields=new Set(['codeKey','patchKey','objectKey','object_key']);
function visit(value:unknown,reference:(key:string)=>string):unknown {
  if(Array.isArray(value))return value.map(item=>visit(item,reference));
  if(!value||typeof value!=='object')return value;
  return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,
    referenceFields.has(key)&&typeof item==='string'&&item ? reference(item):visit(item,reference)]));
}
export function mappedKey(sourceOwner:string,targetOwner:string,key:string) {
  if(!key.startsWith(sourceOwner+'/'))throw new Error('Foreign object reference in archive.');
  return ownedObjectKey(targetOwner,targetOwner+key.slice(sourceOwner.length));
}
/** Discover only semantic object references; never rewrite notes, code or URLs. */
export function referencedObjects(s:MigrationSnapshot) {
  const found=new Map<string,string|null>();
  const add=(key:string,expected:string|null=null)=>{
    // Validate source suffix against the destination storage contract, even for a legacy non-UUID owner.
    mappedKey(s.owner,'00000000-0000-4000-8000-000000000001',key);
    const old=found.get(key);if(old&&expected&&old!==expected)throw new Error('Conflicting source object hashes.');
    found.set(key,expected||old||null);return key;
  };
  visit(s.root.metadata,key=>add(key));for(const row of s.records)visit(row.data,key=>add(key));
  for(const event of s.events)add(event.objectKey,event.contentHash);
  for(const row of s.runtime)visit(row.data,key=>add(key));
  for(const row of s.deletions)mappedKey(s.owner,'00000000-0000-4000-8000-000000000001',row.objectKey);
  return found;
}
/** Expiring coordination leases are retained in the archive, never resumed on a new host. */
export function destinationSnapshot(source:MigrationSnapshot,targetOwner:string):MigrationSnapshot {
  z.string().guid().refine(value=>value===value.toLowerCase()).parse(targetOwner);
  const remap=(key:string)=>mappedKey(source.owner,targetOwner,key),s=structuredClone(source);
  s.backend='postgres';s.owner=targetOwner;s.operational={leases:[],legacy:null};
  s.root.metadata=visit(s.root.metadata,remap) as Record<string,unknown>;
  for(const row of s.records)row.data=visit(row.data,remap) as Record<string,unknown>;
  for(const row of s.events)row.objectKey=remap(row.objectKey);
  for(const row of s.deletions)row.objectKey=remap(row.objectKey);
  for(const row of s.runtime)row.data=visit(row.data,remap) as Record<string,unknown>;
  return withoutSavedGemini(validateSnapshot(s));
}
/** Ignore only transient leases when checking whether a live source changed. */
export function evidenceDigest(s:MigrationSnapshot) {return digest(canonical({...s,operational:{...s.operational,leases:[]}}));}
export function snapshotCounts(s:MigrationSnapshot) {
  return {revision:s.root.revision,records:s.records.length,collections:Object.fromEntries(Object.keys(collections).map(kind=>[kind,s.records.filter(row=>row.kind===kind).length])),
    replayEvents:s.events.length,activityDays:s.activity.length,queuedDeletions:s.deletions.length,deletedEpisodes:s.deletedEpisodes.length,runtimeValues:s.runtime.length};
}
