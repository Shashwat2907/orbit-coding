import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {drizzle} from 'drizzle-orm/pglite';
import {drizzleAdapter} from 'better-auth/adapters/drizzle';
import {privateOwnerConfiguration,provisionPrivateOwner} from '../lib/auth/private-owner.ts';
import {createSelfHostedAuth} from '../lib/auth/self-hosted-core.ts';
import {selfHostedAuthSchema} from '../lib/auth/self-hosted-schema.ts';
import {selfHostedSessionForm} from '../lib/auth/self-hosted-http.ts';
import {verifyAuthDatabaseRole} from '../lib/auth/self-hosted-node.ts';
import type {SqlTransaction} from '../lib/server/postgres-repository.ts';

const owner='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
const email='owner@fixture.invalid',password='First private fixture credential!',replacement='Second private fixture credential!';
const env={ORBIT_AUTH_PROVIDER:'self-hosted',ORBIT_ALLOWED_USER_IDS:owner,ORBIT_WORKER_USER_IDS:owner,
 ORBIT_APP_ORIGIN:'http://localhost:5197',ORBIT_AUTH_SECRET:'fixture-owned-auth-secret-at-least-32-characters',
 ORBIT_DATABASE_URL:'postgresql://orbit_app:fixture@owned-db.invalid/orbit',ORBIT_AUTH_DATABASE_URL:'postgresql://orbit_auth_app:fixture@owned-db.invalid/orbit'};
async function setup(){
 const db=new PGlite();await db.exec(await readFile(new URL('../lib/server/self-hosted-auth.sql',import.meta.url),'utf8'));
 await db.exec('set role orbit_auth_app');
 const auth=createSelfHostedAuth(env,drizzleAdapter(drizzle(db,{schema:selfHostedAuthSchema}),{provider:'pg',schema:selfHostedAuthSchema,transaction:true}));
 const post=(value:string)=>selfHostedSessionForm(new Request(env.ORBIT_APP_ORIGIN+'/auth/session',{method:'POST',headers:{origin:env.ORBIT_APP_ORIGIN},body:new URLSearchParams({email,password:value})}),env,async()=>auth);
 return {db,auth,post};
}
const cookie=(response:Response)=>response.headers.getSetCookie().map(value=>value.split(';')[0]).join('; ');

test('private owner setup uses a new password and the same explicit workspace UUID without any hosted identity API',async()=>{
 const {db,auth,post}=await setup();try{
  assert.deepEqual(await provisionPrivateOwner(db,env,{mode:'create',email:' OWNER@fixture.invalid ',name:'Owner',password}),{owner,mode:'create'});
  const account=(await db.query<{password:string}>('select password from orbit_auth.accounts')).rows[0];
  assert.notEqual(account.password,password);assert.doesNotMatch(account.password,/^\$2/);
  const login=await post(password);assert.match(login.headers.get('location')||'',/auth\/complete/);
  const session=await auth.api.getSession({headers:new Headers({cookie:cookie(login)})});assert.equal(session?.user.id,owner);
  assert.match(login.headers.getSetCookie().join(';'),/HttpOnly/);
  await assert.rejects(provisionPrivateOwner(db,env,{mode:'create',email,password}),/already exists/);
  assert.equal((await db.query('select * from orbit_auth.users')).rows.length,1);
 }finally{await db.close();}
});

test('private recovery revokes existing sessions and tokens, preserves identity and rejects the old password',async()=>{
 const {db,auth,post}=await setup();try{
  await provisionPrivateOwner(db,env,{mode:'create',email,password});const login=await post(password),oldCookie=cookie(login);
  await db.query("insert into orbit_auth.verifications(identifier,value,expires_at,created_at,updated_at) values('reset-fixture','synthetic-token',now()+interval '1 hour',now(),now())");
  await provisionPrivateOwner(db,env,{mode:'reset',email,password:replacement});
  assert.equal(await auth.api.getSession({headers:new Headers({cookie:oldCookie})}),null);
  assert.equal((await db.query('select * from orbit_auth.verifications')).rows.length,0);
  assert.match((await post(password)).headers.get('location')||'',/error=invalid/);
  const session=await auth.api.getSession({headers:new Headers({cookie:cookie(await post(replacement))})});assert.equal(session?.user.id,owner);
  assert.deepEqual((await db.query('select id,email from orbit_auth.users')).rows,[{id:owner,email}]);
 }finally{await db.close();}
});

test('invalid setup, another identity and multiple-account databases cannot overwrite an account',async()=>{
 const {db,post}=await setup();try{
  await provisionPrivateOwner(db,env,{mode:'create',email,password});
  for(const values of [{email:'other@fixture.invalid'},{password:'short'}])await assert.rejects(provisionPrivateOwner(db,env,{mode:'reset',email,password:replacement,...values}));
  await assert.rejects(provisionPrivateOwner(db,{...env,ORBIT_ALLOWED_USER_IDS:other,ORBIT_WORKER_USER_IDS:other},{mode:'reset',email,password:replacement}));
  await db.query('insert into orbit_auth.users(id,name,email,email_verified,created_at,updated_at) values($1,$2,$3,true,now(),now())',[other,'Other','other@fixture.invalid']);
  await assert.rejects(provisionPrivateOwner(db,env,{mode:'reset',email,password:replacement}));
  assert.match((await post(password)).headers.get('location')||'',/auth\/complete/);
 }finally{await db.close();}
});

test('failed setup and recovery roll back account changes and session deletion together',async()=>{
 const {db,post,auth}=await setup();try{
  const failing=(pattern:RegExp):SqlTransaction=>({query:async(sql,parameters)=>{if(pattern.test(sql))throw new Error('Injected interruption');return db.query(sql,parameters);}});
  await assert.rejects(provisionPrivateOwner(failing(/insert into orbit_auth.accounts/),env,{mode:'create',email,password}),/interruption/);
  assert.equal((await db.query('select * from orbit_auth.users')).rows.length,0);
  await provisionPrivateOwner(db,env,{mode:'create',email,password});const login=await post(password);
  await assert.rejects(provisionPrivateOwner(failing(/delete from orbit_auth.verifications/),env,{mode:'reset',email,password:replacement}),/interruption/);
  assert.equal((await auth.api.getSession({headers:new Headers({cookie:cookie(login)})}))?.user.id,owner);
  assert.match((await post(password)).headers.get('location')||'',/auth\/complete/);
 }finally{await db.close();}
});

test('managed Postgres requires an explicit matching host and still rejects retired Supabase targets',()=>{
 const host='ep-private-example.ap-southeast-1.aws.neon.tech';
 const managed={...env,ORBIT_DATABASE_URL:`postgresql://orbit_app:fixture@${host}/orbit`,ORBIT_AUTH_DATABASE_URL:`postgresql://orbit_auth_app:fixture@${host}/orbit`};
 assert.throws(()=>privateOwnerConfiguration(managed),/retired/);
 assert.equal(privateOwnerConfiguration({...managed,ORBIT_MANAGED_DATABASE_HOST:host}),owner);
 assert.throws(()=>privateOwnerConfiguration({...managed,ORBIT_MANAGED_DATABASE_HOST:'different.neon.tech'}),/approved/);
 assert.throws(()=>privateOwnerConfiguration({...managed,ORBIT_DATABASE_URL:'postgresql://orbit_app:fixture@retired.supabase.co/orbit',ORBIT_MANAGED_DATABASE_HOST:'retired.supabase.co'}),/retired/);
});

test('private setup rejects managed targets, mismatched owners and open signup; role preflight rejects elevated database credentials',async()=>{
 assert.equal(privateOwnerConfiguration(env),owner);
 for(const values of [{ORBIT_AUTH_PROVIDER:'supabase'},{ORBIT_ALLOWED_USER_IDS:owner+','+other},{ORBIT_WORKER_USER_IDS:other},{ORBIT_PUBLIC_SIGNUP_ENABLED:'1'},
  {ORBIT_AUTH_DATABASE_URL:'postgresql://orbit_auth_app:fixture@aws-1.pooler.supabase.com/orbit'},
  {ORBIT_DATABASE_URL:'postgresql://orbit_app:fixture@db.project.supabase.co/orbit'},
  {ORBIT_AUTH_DATABASE_URL:'postgresql://postgres:fixture@owned-db.invalid/orbit'},
  {ORBIT_AUTH_DATABASE_URL:'postgresql://orbit_auth_app:fixture@another-db.invalid/orbit'},
  {ORBIT_AUTH_DATABASE_URL:env.ORBIT_AUTH_DATABASE_URL+'?sslmode=disable'}])assert.throws(()=>privateOwnerConfiguration({...env,...values}));
 const role={name:'orbit_auth_app',rolsuper:false,rolbypassrls:false,rolcreaterole:false,rolcreatedb:false,inherited_role:false};
 await verifyAuthDatabaseRole({query:async()=>({rows:[role]})});
 for(const values of [{name:'postgres'},{rolsuper:true},{inherited_role:true}])await assert.rejects(verifyAuthDatabaseRole({query:async()=>({rows:[{...role,...values}]})}));
});
