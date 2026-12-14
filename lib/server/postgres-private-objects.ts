import {ownedTransaction,type TransactionalSql,type SqlTransaction} from './postgres-repository.ts';
import {MAX_OBJECT_BYTES,ownedObjectKey,objectDigest,type PrivateObjects} from './private-object-contract.ts';

/** Small private evidence on the existing database; never a public object URL. */
export class PostgresPrivateObjects implements PrivateObjects {
 readonly needsWorkspaceBeforeCopy=true as const;
 private readonly db:TransactionalSql;
 constructor(db:TransactionalSql){this.db=db;}
 async verifyConfiguration(){
  await this.db.transaction(async tx=>{
   const row=(await tx.query<{enabled:boolean;forced:boolean;owner_access:boolean;usable:boolean;dangerous:boolean;exposed:boolean}>(`SELECT
    c.relrowsecurity AS enabled,c.relforcerowsecurity AS forced,pg_has_role(current_user,c.relowner,'MEMBER') AS owner_access,
    (has_table_privilege(current_user,c.oid,'SELECT') AND has_table_privilege(current_user,c.oid,'INSERT') AND has_table_privilege(current_user,c.oid,'DELETE')) AS usable,
    has_table_privilege(current_user,c.oid,'UPDATE,TRUNCATE,REFERENCES,TRIGGER') AS dangerous,
    (EXISTS(SELECT 1 FROM aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) acl WHERE acl.grantee=0)
     OR EXISTS(SELECT 1 FROM pg_roles r WHERE r.rolname IN ('anon','authenticated') AND has_table_privilege(r.oid,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'))) AS exposed
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='orbit_runtime' AND c.relname='private_objects' AND c.relkind='r'`)).rows[0];
   if(!row||!row.enabled||!row.forced||row.owner_access||!row.usable||row.dangerous||row.exposed)throw new Error('Private database objects schema or permissions are not ready.');
  });
 }
 async get(owner:string,key:string){
  ownedObjectKey(owner,key);
  const namespace=key.split('/',2)[1];
  return ownedTransaction(this.db,owner,async tx=>{
   const row=(await tx.query<{bytes:Uint8Array;sha256:string}>('SELECT bytes,sha256 FROM orbit_runtime.private_objects WHERE owner=$1 AND object_key=$2',[owner,key])).rows[0];
   if(!row)return null;
   const bytes=new Uint8Array(row.bytes);
   if(bytes.byteLength>MAX_OBJECT_BYTES||objectDigest(bytes)!==row.sha256)throw new Error('Private database object integrity check failed.');
   return bytes;
  },{transferCategory:namespace==='attempts'?'source':namespace==='replay'?'replay':'other'});
 }
 async putImmutable(owner:string,key:string,bytes:Uint8Array,contentType:string){
  ownedObjectKey(owner,key);
  if(bytes.byteLength>MAX_OBJECT_BYTES||!['text/plain','application/json'].includes(contentType))throw new Error('Unsupported private object size or type.');
  const hash=objectDigest(bytes);
  for(let attempt=0;attempt<3;attempt++)try{await ownedTransaction(this.db,owner,async tx=>{
   // Same-key retries never acquire permission to replace stored bytes.
   await tx.query('INSERT INTO orbit_runtime.private_objects(owner,object_key,sha256,content_type,bytes) VALUES($1,$2,$3,$4,$5) ON CONFLICT(owner,object_key) DO NOTHING',[owner,key,hash,contentType,Buffer.from(bytes)]);
   const row=(await tx.query<{sha256:string;size:number}>('SELECT sha256,octet_length(bytes) AS size FROM orbit_runtime.private_objects WHERE owner=$1 AND object_key=$2',[owner,key])).rows[0];
   if(!row||row.sha256!==hash||row.size!==bytes.byteLength)throw new Error('Private object verification failed; existing content was not overwritten.');
  });return;}catch(error){if(attempt===2||(error as {code?:string}).code!=='40001')throw error;}
 }
 private async verifyBatch(tx:SqlTransaction,owner:string,values:{key:string;sha256:string;bytes:number}[]){
  const rows=(await tx.query<{object_key:string;sha256:string;actual:string;size:number}>(`SELECT object_key,sha256,encode(sha256(bytes),'hex') AS actual,octet_length(bytes) AS size
   FROM orbit_runtime.private_objects WHERE owner=$1 AND object_key=ANY($2::text[])`,[owner,values.map(row=>row.key)])).rows;
  const expected=new Map(values.map(row=>[row.key,row]));
  if(rows.length!==expected.size||rows.some(row=>{const value=expected.get(row.object_key);return !value||value.sha256!==row.sha256||value.sha256!==row.actual||value.bytes!==row.size;}))throw new Error('Private object batch verification failed; existing content was not overwritten.');
 }
 async verifyImmutableBatch(owner:string,values:{key:string;sha256:string;bytes:number}[]){
  if(values.length>50||new Set(values.map(row=>row.key)).size!==values.length)throw new Error('Invalid private object batch.');
  for(const row of values){ownedObjectKey(owner,row.key);if(!/^[a-f0-9]{64}$/.test(row.sha256)||!Number.isSafeInteger(row.bytes)||row.bytes<0||row.bytes>MAX_OBJECT_BYTES)throw new Error('Invalid object expectation.');}
  if(values.length)await ownedTransaction(this.db,owner,tx=>this.verifyBatch(tx,owner,values));
 }
 async missingImmutableKeys(owner:string,keys:string[]){
  if(keys.length>200)throw new Error('Invalid private object inventory batch.');
  for(const key of keys)ownedObjectKey(owner,key);
  if(!keys.length)return [];
  const stored=await ownedTransaction(this.db,owner,async tx=>new Set((await tx.query<{object_key:string}>('SELECT object_key FROM orbit_runtime.private_objects WHERE owner=$1 AND object_key=ANY($2::text[])',[owner,keys])).rows.map(row=>row.object_key)));
  return keys.filter(key=>!stored.has(key));
 }
 async putImmutableBatch(owner:string,values:{key:string;bytes:Uint8Array;contentType:string}[]){
  if(values.length>50||new Set(values.map(row=>row.key)).size!==values.length)throw new Error('Invalid private object batch.');
  for(const row of values){ownedObjectKey(owner,row.key);if(row.bytes.length>MAX_OBJECT_BYTES||!['text/plain','application/json'].includes(row.contentType))throw new Error('Unsupported private object size or type.');}
  if(values.reduce((n,row)=>n+row.bytes.length,0)>10_000_000)throw new Error('Private object batch is too large.');
  if(!values.length)return;
  const rows=values.map(row=>({key:row.key,sha256:objectDigest(row.bytes),contentType:row.contentType,payload:Buffer.from(row.bytes).toString('base64')}));
  for(let attempt=0;attempt<3;attempt++)try{
   await ownedTransaction(this.db,owner,async tx=>{
    await tx.query(`INSERT INTO orbit_runtime.private_objects(owner,object_key,sha256,content_type,bytes)
     SELECT $1,key,sha256,"contentType",decode(payload,'base64') FROM jsonb_to_recordset($2::jsonb)
      AS incoming(key text,sha256 text,"contentType" text,payload text) ON CONFLICT(owner,object_key) DO NOTHING`,[owner,JSON.stringify(rows)]);
    await this.verifyBatch(tx,owner,values.map((row,i)=>({key:row.key,bytes:row.bytes.length,sha256:rows[i].sha256})));
   });return;
  }catch(error){if(attempt===2||(error as {code?:string}).code!=='40001')throw error;}
 }
 async removeReplay(owner:string,keys:string[]){
  // Validate all keys before entering a transaction; never remove submitted code.
  ownedObjectKey(owner,owner+'/replay/validation');
  for(const key of keys){ownedObjectKey(owner,key);if(!key.startsWith(owner+'/replay/'))throw new Error('Replay cleanup cannot remove submitted code.');}
  if(!keys.length)return;
  await ownedTransaction(this.db,owner,async tx=>{
   for(let index=0;index<keys.length;index+=100)await tx.query('DELETE FROM orbit_runtime.private_objects WHERE owner=$1 AND object_key=ANY($2::text[])',[owner,keys.slice(index,index+100)]);
  });
 }
}
