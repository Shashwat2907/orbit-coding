import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import {drizzle} from 'drizzle-orm/pglite';
import {drizzleAdapter} from 'better-auth/adapters/drizzle';
import {readOwnerRecovery,encryptOwnerRecovery,decryptOwnerRecovery,restoreOwnerRecovery} from '../lib/auth/owner-recovery.ts';
import {provisionPrivateOwner} from '../lib/auth/private-owner.ts';
import {createSelfHostedAuth} from '../lib/auth/self-hosted-core.ts';
import {selfHostedAuthSchema} from '../lib/auth/self-hosted-schema.ts';
import type {SqlTransaction} from '../lib/server/postgres-repository.ts';

const owner='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
const password='Private recovery fixture password!',email='owner@recovery.invalid',secret=Buffer.alloc(32,14).toString('base64');
const env={ORBIT_AUTH_PROVIDER:'self-hosted',ORBIT_ALLOWED_USER_IDS:owner,ORBIT_WORKER_USER_IDS:owner,
 ORBIT_APP_ORIGIN:'http://localhost:5197',ORBIT_AUTH_SECRET:'fixture-owned-auth-secret-at-least-32-characters',
 ORBIT_DATABASE_URL:'postgresql://orbit_app:fixture@owned-db.invalid/orbit',ORBIT_AUTH_DATABASE_URL:'postgresql://orbit_auth_app:fixture@owned-db.invalid/orbit'};
async function database(path?:string){const db=new PGlite(path);await db.exec(await readFile('lib/server/self-hosted-auth.sql','utf8'));await db.exec('SET ROLE orbit_auth_app');return db;}
function auth(db:PGlite){return createSelfHostedAuth(env,drizzleAdapter(drizzle(db,{schema:selfHostedAuthSchema}),{provider:'pg',schema:selfHostedAuthSchema,transaction:true}));}
async function login(db:PGlite,value=password){return auth(db).handler(new Request(env.ORBIT_APP_ORIGIN+'/api/auth/sign-in/email',{method:'POST',headers:{origin:env.ORBIT_APP_ORIGIN,'content-type':'application/json','x-orbit-auth-client':'127.0.0.1'},body:JSON.stringify({email,password:value})}));}
const cookie=(response:Response)=>response.headers.getSetCookie().map(value=>value.split(';')[0]).join('; ');

test('owner backup uses a read-only snapshot and excludes session/reset tokens without revoking live access',async()=>{
 const db=await database();
 try{
  await provisionPrivateOwner(db,env,{mode:'create',email,password,name:'Recovery owner'});
  const loggedIn=await login(db),existingCookie=cookie(loggedIn);assert.equal(loggedIn.status,200);
  await db.query("INSERT INTO orbit_auth.verifications(identifier,value,expires_at,created_at,updated_at) VALUES('reset','synthetic-private-reset-token',now()+interval '1 hour',now(),now())");
  const calls:string[]=[];const sql:SqlTransaction={query:async<T>(text:string,args?:unknown[])=>{calls.push(text);return db.query<T>(text,args);}};
  const value=await readOwnerRecovery(sql,owner);
  assert.match(calls[0],/READ ONLY/);assert(!calls.some(text=>/\b(INSERT|UPDATE|DELETE|LOCK)\b/i.test(text)));
  assert(!JSON.stringify(value).includes('synthetic-private-reset-token'));assert(!JSON.stringify(value).includes(existingCookie));
  assert.equal((await auth(db).api.getSession({headers:new Headers({cookie:existingCookie})}))?.user.id,owner);
  assert.equal((await db.query('SELECT id FROM orbit_auth.verifications')).rows.length,1);
 }finally{await db.close();}
});

test('encrypted account backups are randomized and reject tampering, wrong owner/key, malformed base64 and excessive input',async()=>{
 const db=await database();
 try{
  await provisionPrivateOwner(db,env,{mode:'create',email,password});const original=await readOwnerRecovery(db,owner);
  const first=encryptOwnerRecovery(original,owner,secret),second=encryptOwnerRecovery(original,owner,secret);
  assert.notEqual(first,second);assert.deepEqual(decryptOwnerRecovery(first,owner,secret),original);
  for(const value of [email,password,original.account.password,secret])assert(!first.includes(value));
  for(const [who,key]of[[other,secret],[owner,Buffer.alloc(32,15).toString('base64')]])assert.throws(()=>decryptOwnerRecovery(first,who,key),/Owner recovery/);
  for(const field of ['salt','iv','tag','data']){const changed=JSON.parse(first);changed[field]='!'+changed[field].slice(1);assert.throws(()=>decryptOwnerRecovery(JSON.stringify(changed),owner,secret),/Owner recovery/);}
  const tampered=JSON.parse(first);const bytes=Buffer.from(tampered.data,'base64');bytes[0]^=1;tampered.data=bytes.toString('base64');assert.throws(()=>decryptOwnerRecovery(JSON.stringify(tampered),owner,secret));
  assert.throws(()=>decryptOwnerRecovery(' '.repeat(75001),owner,secret));
  assert.throws(()=>encryptOwnerRecovery({...original,account:{...original.account,userId:other}},owner,secret));
 }finally{await db.close();}
});

test('a fresh restored account retains its password/identity through a database restart but never revives a source session',async()=>{
 const source=await database(),directory=await mkdtemp(join(tmpdir(),'orbit-owner-recovery-'));let target:PGlite|undefined;
 try{
  await provisionPrivateOwner(source,env,{mode:'create',email,password});const oldCookie=cookie(await login(source));
  const original=await readOwnerRecovery(source,owner),encrypted=encryptOwnerRecovery(original,owner,secret);
  const path=join(directory,'database');target=await database(path);
  assert.deepEqual(await restoreOwnerRecovery(target,decryptOwnerRecovery(encrypted,owner,secret),owner),{restored:true,ownerIdPreserved:true,activeSessionsRestored:0,resetTokensRestored:0});
  await target.close();target=new PGlite(path);await target.exec('SET ROLE orbit_auth_app');
  assert.equal(await auth(target).api.getSession({headers:new Headers({cookie:oldCookie})}),null);
  const restored=await readOwnerRecovery(target,owner);assert.deepEqual(restored.user,original.user);assert.deepEqual(restored.account,original.account);
  assert.equal((await login(target,'Wrong recovery fixture password!')).status,401);
  const result=await login(target);assert.equal(result.status,200);
  assert.equal((await auth(target).api.getSession({headers:new Headers({cookie:cookie(result)})}))?.user.id,owner);
  await assert.rejects(restoreOwnerRecovery(target,original,owner));
  assert.equal((await login(source)).status,200,'Source account remains unchanged');
 }finally{await source.close();await target?.close();await rm(directory,{recursive:true,force:true});}
});

test('recovery refuses an occupied target, pending reset tokens, wrong identities and incompatible source account shapes',async()=>{
 const source=await database(),target=await database();
 try{
  await provisionPrivateOwner(source,env,{mode:'create',email,password});const original=await readOwnerRecovery(source,owner);
  await target.query("INSERT INTO orbit_auth.verifications(identifier,value,expires_at,created_at,updated_at) VALUES('pending','never-revive',now()+interval '1 hour',now(),now())");
  await assert.rejects(restoreOwnerRecovery(target,original,owner));assert.equal((await target.query('SELECT id FROM orbit_auth.users')).rows.length,0);
  await assert.rejects(readOwnerRecovery(source,other));
  await source.query("UPDATE orbit_auth.accounts SET access_token='fixture-provider-token'");await assert.rejects(readOwnerRecovery(source,owner));
  await source.query('UPDATE orbit_auth.accounts SET access_token=null');await source.query('UPDATE orbit_auth.users SET email_verified=false');await assert.rejects(readOwnerRecovery(source,owner));
  await source.query('UPDATE orbit_auth.users SET email_verified=true');
  await source.exec('RESET ROLE;ALTER TABLE orbit_auth.users ADD COLUMN unsupported text;SET ROLE orbit_auth_app');await assert.rejects(readOwnerRecovery(source,owner));
 }finally{await source.close();await target.close();}
});

test('an interrupted account restore rolls back identity insertion before leaving any partial login',async()=>{
 const source=await database(),target=await database();
 try{
  await provisionPrivateOwner(source,env,{mode:'create',email,password});const value=await readOwnerRecovery(source,owner);
  const broken:SqlTransaction={query:async<T>(sql:string,args?:unknown[])=>{if(/INSERT INTO orbit_auth.accounts/.test(sql))throw Error('Fixture interruption');return target.query<T>(sql,args);}};
  await assert.rejects(restoreOwnerRecovery(broken,value,owner));
  assert.equal((await target.query('SELECT id FROM orbit_auth.users')).rows.length,0);
  assert.equal((await target.query('SELECT id FROM orbit_auth.accounts')).rows.length,0);
  await restoreOwnerRecovery(target,value,owner);assert.equal((await login(target)).status,200);
 }finally{await source.close();await target.close();}
});
