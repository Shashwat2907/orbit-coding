import {createCipheriv,createDecipheriv,hkdfSync,randomBytes} from 'node:crypto';
import {z} from 'zod';
import type {SqlTransaction} from '../server/postgres-repository.ts';
import {migrationTimestamp} from '../server/migration-snapshot.ts';

const uuid=z.string().uuid(),stamp=z.string().datetime({offset:true});
const schema=z.object({
 format:z.literal('orbit-owner-recovery'),version:z.literal(1),createdAt:stamp,
 user:z.object({id:uuid,name:z.string().min(1).max(100),email:z.email().max(254),emailVerified:z.literal(true),image:z.string().max(4096).nullable(),createdAt:stamp,updatedAt:stamp}).strict(),
 account:z.object({id:uuid,accountId:z.string().min(1).max(1024),providerId:z.literal('credential'),userId:uuid,password:z.string().min(32).max(1024),createdAt:stamp,updatedAt:stamp}).strict(),
}).strict();
export type OwnerRecovery=z.infer<typeof schema>;
const failure=()=>new Error('Owner recovery is invalid, incompatible or unavailable. No existing account was changed.');
function validate(input:unknown,owner:string):OwnerRecovery{
 const result=schema.safeParse(input);
 if(!uuid.safeParse(owner).success||!result.success||result.data.user.id!==owner||result.data.account.userId!==owner)throw failure();
 return result.data;
}
const columns={users:['id','name','email','email_verified','image','created_at','updated_at'],accounts:['id','account_id','provider_id','user_id','access_token','refresh_token','id_token','access_token_expires_at','refresh_token_expires_at','scope','password','created_at','updated_at']};
async function checkSchema(sql:SqlTransaction){
 const rows=(await sql.query<{table_name:string;column_name:string}>(`SELECT c.relname AS table_name,a.attname AS column_name
  FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='orbit_auth' AND c.relname IN ('users','accounts') AND c.relkind='r' AND a.attnum>0 AND NOT a.attisdropped`)).rows;
 const expected=Object.entries(columns).flatMap(([table,names])=>names.map(name=>table+'.'+name));
 if(rows.length!==expected.length||rows.some(row=>!expected.includes(row.table_name+'.'+row.column_name)))throw failure();
}

/** Dedicated restricted auth connection only. No session or reset-token export. */
export async function readOwnerRecovery(sql:SqlTransaction,owner:string):Promise<OwnerRecovery>{
 if(!uuid.safeParse(owner).success)throw failure();
 await sql.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 try{
  await checkSchema(sql);
  const users=(await sql.query<OwnerRecovery['user']>(`SELECT id,name,email,email_verified AS "emailVerified",image,
   created_at::text AS "createdAt",updated_at::text AS "updatedAt" FROM orbit_auth.users WHERE id=$1`,[owner])).rows;
  const accounts=(await sql.query<OwnerRecovery['account']&{hasProviderTokens:boolean}>(`SELECT id,account_id AS "accountId",provider_id AS "providerId",user_id AS "userId",password,
   created_at::text AS "createdAt",updated_at::text AS "updatedAt",
   (access_token IS NOT NULL OR refresh_token IS NOT NULL OR id_token IS NOT NULL OR scope IS NOT NULL
    OR access_token_expires_at IS NOT NULL OR refresh_token_expires_at IS NOT NULL) AS "hasProviderTokens"
   FROM orbit_auth.accounts WHERE user_id=$1 LIMIT 2`,[owner])).rows;
  if(users.length!==1||accounts.length!==1||accounts[0].hasProviderTokens)throw failure();
  const {hasProviderTokens,...account}=accounts[0];void hasProviderTokens;
  const iso=migrationTimestamp;
  const result=validate({format:'orbit-owner-recovery',version:1,createdAt:new Date().toISOString(),
   user:{...users[0],createdAt:iso(users[0].createdAt),updatedAt:iso(users[0].updatedAt)},
   account:{...account,createdAt:iso(account.createdAt),updatedAt:iso(account.updatedAt)}},owner);
  await sql.query('COMMIT');return result;
 }catch{await sql.query('ROLLBACK').catch(()=>{});throw failure();}
}

const envelope=z.object({format:z.literal('orbit-encrypted-owner-recovery'),version:z.literal(1),kdf:z.literal('hkdf-sha256'),
 salt:z.string().max(48),iv:z.string().max(24),tag:z.string().max(32),data:z.string().min(1).max(70000)}).strict();
function decode(value:string,size?:number){const bytes=Buffer.from(value,'base64');if(bytes.toString('base64')!==value||size!==undefined&&bytes.length!==size)throw failure();return bytes;}
function key(secret:string,salt:Uint8Array){return Buffer.from(hkdfSync('sha256',decode(secret,32),salt,'orbit-owner-recovery-v1',32));}
function aad(owner:string){if(!uuid.safeParse(owner).success)throw failure();return Buffer.from('orbit-owner-recovery:v1:'+owner);}
/** Derive a separate recovery key; the original server key is never written. */
export function encryptOwnerRecovery(input:OwnerRecovery,owner:string,secret:string):string{
 try{
  const value=validate(input,owner),salt=randomBytes(32),iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(secret,salt),iv);
  cipher.setAAD(aad(owner));const data=Buffer.concat([cipher.update(JSON.stringify(value),'utf8'),cipher.final()]);
  return JSON.stringify({format:'orbit-encrypted-owner-recovery',version:1,kdf:'hkdf-sha256',salt:salt.toString('base64'),iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),data:data.toString('base64')})+'\n';
 }catch{throw failure();}
}
export function decryptOwnerRecovery(input:string,owner:string,secret:string):OwnerRecovery{
 try{
  if(Buffer.byteLength(input)>75000)throw failure();
  const value=envelope.parse(JSON.parse(input)),decipher=createDecipheriv('aes-256-gcm',key(secret,decode(value.salt,32)),decode(value.iv,12));
  decipher.setAAD(aad(owner));decipher.setAuthTag(decode(value.tag,16));
  const plain=Buffer.concat([decipher.update(decode(value.data)),decipher.final()]);
  if(plain.byteLength>50000)throw failure();return validate(JSON.parse(plain.toString('utf8')),owner);
 }catch{throw failure();}
}

/** Empty target only, in one transaction. Never a normal startup or HTTP action. */
export async function restoreOwnerRecovery(sql:SqlTransaction,input:OwnerRecovery,owner:string){
 const value=validate(input,owner);
 await sql.query('BEGIN');
 try{
  await checkSchema(sql);
  await sql.query('LOCK TABLE orbit_auth.users IN SHARE ROW EXCLUSIVE MODE');
  const occupied=(await sql.query<{occupied:boolean}>(`SELECT EXISTS(SELECT 1 FROM orbit_auth.users)
   OR EXISTS(SELECT 1 FROM orbit_auth.accounts) OR EXISTS(SELECT 1 FROM orbit_auth.sessions)
   OR EXISTS(SELECT 1 FROM orbit_auth.verifications) OR EXISTS(SELECT 1 FROM orbit_auth.mail_outbox) AS occupied`)).rows[0];
  if(!occupied||occupied.occupied)throw failure();
  const u=value.user,a=value.account;
  await sql.query(`INSERT INTO orbit_auth.users(id,name,email,email_verified,image,created_at,updated_at) VALUES($1,$2,$3,$4,$5,$6,$7)`,[u.id,u.name,u.email,u.emailVerified,u.image,u.createdAt,u.updatedAt]);
  await sql.query(`INSERT INTO orbit_auth.accounts(id,account_id,provider_id,user_id,password,created_at,updated_at) VALUES($1,$2,$3,$4,$5,$6,$7)`,[a.id,a.accountId,a.providerId,a.userId,a.password,a.createdAt,a.updatedAt]);
  await sql.query('COMMIT');
  return {restored:true,ownerIdPreserved:true,activeSessionsRestored:0,resetTokensRestored:0};
 }catch{await sql.query('ROLLBACK').catch(()=>{});throw failure();}
}
