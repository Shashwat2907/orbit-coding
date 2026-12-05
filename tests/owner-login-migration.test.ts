import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {hash} from 'bcryptjs';
import {ownerLoginMigration} from '../lib/server/owner-login-migration.ts';
import {verifyOrbitPassword} from '../lib/auth/passwords.ts';

const id='00000000-0000-4000-8000-000000000001',password='A migration fixture credential only!';
test('owner login migration preserves the UUID, actual credential and learning rows without granting access to the provisioning secret',async()=>{
 const db=new PGlite();try{
  const auth=await readFile(new URL('../lib/server/self-hosted-auth.sql',import.meta.url),'utf8'),workspace=await readFile(new URL('../lib/server/postgres-workspace.sql',import.meta.url),'utf8');
  await db.exec('create role anon;create role authenticated;create role orbit_app;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,encrypted_password text,created_at timestamptz,updated_at timestamptz);');
  await db.exec(workspace);const stored=await hash(password,4);
  await db.query('insert into auth.users values($1,$2,now(),$3,now(),now())',[id,'owner@fixture.invalid',stored]);
  await db.query("insert into orbit_runtime.workspaces(owner,revision,metadata) values($1,42,'{\"preserved\":true}')",[id]);
  await db.exec(ownerLoginMigration(auth));
  const row=(await db.query<{id:string;password:string}>('select u.id,a.password from orbit_auth.users u join orbit_auth.accounts a on a.user_id=u.id')).rows[0];
  assert.equal(row.id,id);assert.equal(row.password,stored);assert(await verifyOrbitPassword({hash:row.password,password}));
  assert.equal((await db.query<{revision:number}>('select revision from orbit_runtime.workspaces')).rows[0].revision,42);
  assert.equal((await db.query<{same:boolean}>('select encrypted_password=$1 as same from auth.users',[stored])).rows[0].same,true);
  await db.exec('set role orbit_app');await assert.rejects(db.query('select secret from orbit_auth._setup_credential'));
  await db.exec('reset role;set role orbit_auth_app');await assert.rejects(db.query('select secret from orbit_auth._setup_credential'));
  await db.exec('reset role');assert.equal((await db.query<{n:number}>('select count(*)::int as n from orbit_auth._setup_credential')).rows[0].n,1);
 }finally{await db.close();}
});
