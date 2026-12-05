import {createClient, type SupabaseClient} from '@supabase/supabase-js';
import {z} from 'zod';
import {migrationBatches} from './migration-batches.ts';
import {FilesystemPrivateObjects} from './filesystem-private-objects.ts';
import {PostgresPrivateObjects} from './postgres-private-objects.ts';
import type {TransactionalSql} from './postgres-repository.ts';
import {MAX_OBJECT_BYTES, objectDigest, ownedObjectKey, type PrivateObjects} from './private-object-contract.ts';
export {objectDigest, ownedObjectKey, type PrivateObjects} from './private-object-contract.ts';

const uuid = z.string().guid();

/** Server only. The caller supplies a verified owner; the service key never reaches a browser. */
export class SupabasePrivateObjects implements PrivateObjects {
  private readonly client: SupabaseClient;
  private readonly bucket: string;
  constructor(client: SupabaseClient, bucket: string) {
    this.client = client;
    this.bucket = z.string().regex(/^[a-z0-9][a-z0-9-]{1,62}$/).parse(bucket);
  }
  private async privateBucket() {
    const {data, error} = await this.client.storage.getBucket(this.bucket);
    if (error || !data || data.public !== false) throw new Error('Private object storage is unavailable or misconfigured.');
    return this.client.storage.from(this.bucket);
  }
  async verifyConfiguration() {await this.privateBucket();}
  async get(owner: string, key: string) {
    ownedObjectKey(owner, key);
    const bucket = await this.privateBucket();
    const {data, error} = await bucket.download(key);
    if (error) {
      if (['404', 'NoSuchKey', 'not_found'].includes(String((error as {statusCode?: string; code?: string}).statusCode))
        || (error as {code?: string}).code === 'NoSuchKey') return null;
      throw new Error('Private object could not be read.');
    }
    if (!data || data.size > MAX_OBJECT_BYTES) throw new Error('Private object exceeds the supported size.');
    return new Uint8Array(await data.arrayBuffer());
  }
  async putImmutable(owner: string, key: string, bytes: Uint8Array, contentType: string) {
    ownedObjectKey(owner, key);
    if (bytes.byteLength > MAX_OBJECT_BYTES) throw new Error('Private object exceeds the supported size.');
    if (!['text/plain', 'application/json'].includes(contentType)) throw new Error('Unsupported private object type.');
    const bucket = await this.privateBucket();
    const {error} = await bucket.upload(key, new Blob([new Uint8Array(bytes)], {type: contentType}), {contentType, upsert: false, cacheControl: '0'});
    if (error) {
      const code = (error as {statusCode?: string; code?: string}).code;
      if (!['Duplicate', 'ResourceAlreadyExists'].includes(code || '') && !['409', '400'].includes(String((error as {statusCode?: string}).statusCode))) {
        throw new Error('Private object could not be saved.');
      }
      // A lost acknowledgement can look like a duplicate. Only identical bytes
      // count as success; never replace a different snapshot during retry.
    }
    const stored = await this.get(owner, key);
    if (!stored || objectDigest(stored) !== objectDigest(bytes)) throw new Error('Private object verification failed; existing content was not overwritten.');
  }
  async removeReplay(owner: string, keys: string[]) {
    uuid.parse(owner);
    for (const key of keys) {
      ownedObjectKey(owner, key);
      if (!key.startsWith(owner+'/replay/')) throw new Error('Replay cleanup cannot remove submitted code.');
    }
    if (!keys.length) return;
    const bucket = await this.privateBucket();
    for (let i = 0; i < keys.length; i += 100) {
      const {error} = await bucket.remove(keys.slice(i, i + 100));
      if (error) throw new Error('Replay cleanup will retry.');
    }
  }
}

export function privateObjectsFromEnvironment(env: Record<string, string | undefined>,database?:TransactionalSql) {
  const backend = z.enum(['supabase', 'filesystem','postgres']).parse(env.ORBIT_OBJECT_STORAGE || 'supabase');
  if(backend==='postgres'){
    if(!database)throw new Error('Private database objects require the existing restricted database connection.');
    return new PostgresPrivateObjects(database);
  }
  if (backend === 'filesystem') return new FilesystemPrivateObjects(z.string().min(1).parse(env.ORBIT_OBJECT_DIRECTORY));
  const config = z.object({url: z.string().url(), key: z.string().min(20), bucket: z.string()}).parse({
    url: env.NEXT_PUBLIC_SUPABASE_URL, key: env.SUPABASE_STORAGE_SECRET_KEY, bucket: env.ORBIT_PRIVATE_BUCKET,
  });
  if (new URL(config.url).protocol !== 'https:') throw new Error('Private storage requires HTTPS.');
  const client = createClient(config.url, config.key, {auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false},
    global:{fetch:(input,init)=>fetch(input,{...init,signal:AbortSignal.any([...(init?.signal?[init.signal]:[]),AbortSignal.timeout(20000)])})}});
  return new SupabasePrivateObjects(client, config.bucket);
}

export type ObjectTransfer = {sourceKey: string; sha256: string; bytes: number; contentType: 'text/plain' | 'application/json'};
/** Explicit mapping only. No account discovery, inference, deletion or source writes. */
export async function copyOwnedObjects(input: {
  sourceOwner: string; targetOwner: string; entries: ObjectTransfer[];
  readSource: (key: string) => Promise<Uint8Array | null>; target: PrivateObjects;
}) {
  const {sourceOwner, targetOwner, entries, readSource, target} = input;
  uuid.parse(targetOwner);
  if (!sourceOwner || /[/\\\u0000-\u001f]/.test(sourceOwner)) throw new Error('Explicit source owner required.');
  const mappings = new Map<string, string>();
  // Validate the entire manifest before any uploads.
  for (const entry of entries) {
    if (!entry.sourceKey.startsWith(sourceOwner+'/') || mappings.has(entry.sourceKey)
      || !/^[a-f0-9]{64}$/.test(entry.sha256) || !Number.isSafeInteger(entry.bytes) || entry.bytes < 0 || entry.bytes > MAX_OBJECT_BYTES
      || !['text/plain', 'application/json'].includes(entry.contentType)) throw new Error('Invalid object migration manifest.');
    const destination = targetOwner+entry.sourceKey.slice(sourceOwner.length);
    ownedObjectKey(targetOwner, destination);
    mappings.set(entry.sourceKey, destination);
  }
  if(target.putImmutableBatch&&target.verifyImmutableBatch){
    let pending:{key:string;bytes:Uint8Array;contentType:string}[]=[],size=0;
    const flush=async()=>{
      if(!pending.length)return;
      await target.putImmutableBatch!(targetOwner,pending);
      await target.verifyImmutableBatch!(targetOwner,pending.map(row=>({key:row.key,bytes:row.bytes.length,sha256:objectDigest(row.bytes)})));
      pending=[];size=0;
    };
    for(const entry of entries){
      const bytes=await readSource(entry.sourceKey);
      if(!bytes||bytes.byteLength!==entry.bytes||objectDigest(bytes)!==entry.sha256)throw new Error('Source object is missing or changed; recapture the migration archive.');
      if(pending.length>=50||size+bytes.length>2_000_000)await flush();
      pending.push({key:mappings.get(entry.sourceKey)!,bytes,contentType:entry.contentType});size+=bytes.length;
    }
    await flush();return mappings;
  }
  await migrationBatches(entries,async entry=>{
    const source = await readSource(entry.sourceKey);
    if (!source || source.byteLength !== entry.bytes || objectDigest(source) !== entry.sha256) throw new Error('Source object is missing or changed; recapture the migration archive.');
    const key = mappings.get(entry.sourceKey)!;
    await target.putImmutable(targetOwner, key, source, entry.contentType);
    const copied = await target.get(targetOwner, key);
    if (!copied || copied.byteLength !== entry.bytes || objectDigest(copied) !== entry.sha256) throw new Error('Destination object did not match its source.');
  });
  return mappings;
}
