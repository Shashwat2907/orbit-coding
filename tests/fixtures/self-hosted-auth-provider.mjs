// Explicit production-process fixture. Real Better Auth and SQL execute; pg's
// network transport is replaced with disposable PGlite, never a real database.
import {createRequire} from 'node:module';
import {readFile,writeFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {hashPassword} from 'better-auth/crypto';
import {provisionPrivateOwner} from '../../lib/auth/private-owner.ts';
import nodemailer from 'nodemailer';
if(process.env.ORBIT_AUTH_FIXTURE!=='1'||process.env.ORBIT_AUTH_PROVIDER!=='self-hosted')throw new Error('Self-hosted fixture requires explicit isolation.');
const db=new PGlite();
await db.exec(await readFile(new URL('../../lib/server/self-hosted-auth.sql',import.meta.url),'utf8'));
const password=await hashPassword('Local auth fixture password only!');
await db.exec('set role orbit_auth_app');
await provisionPrivateOwner(db,{ORBIT_AUTH_PROVIDER:'self-hosted',ORBIT_ALLOWED_USER_IDS:'00000000-0000-4000-8000-000000000001',ORBIT_WORKER_USER_IDS:'00000000-0000-4000-8000-000000000001',
 ORBIT_DATABASE_URL:'postgresql://orbit_app:fixture@owned-fixture.invalid/orbit',ORBIT_AUTH_DATABASE_URL:'postgresql://orbit_auth_app:fixture@owned-fixture.invalid/orbit'},
 {mode:'create',email:'alice@fixture.invalid',name:'Fixture learner',password:'Local auth fixture password only!'});
for(const [suffix,email,verified] of [['2','bob',true],['3','unverified',false]]){
 const id='00000000-0000-4000-8000-00000000000'+suffix;
 await db.query('insert into orbit_auth.users(id,name,email,email_verified,created_at,updated_at) values($1,$2,$3,$4,now(),now())',[id,'Fixture learner',email+'@fixture.invalid',verified]);
 await db.query("insert into orbit_auth.accounts(account_id,provider_id,user_id,password,created_at,updated_at) values($1,'credential',$2,$3,now(),now())",[id,id,password]);
}
await db.exec('set role orbit_auth_app');
const mailbox=[];
if(process.env.ORBIT_AUTH_FIXTURE_MAIL_SEED==='1')await db.query("insert into orbit_auth.mail_outbox(payload,expires_at) values($1::jsonb,now()+interval '15 minutes')",[JSON.stringify({kind:'verify',userId:'00000000-0000-4000-8000-000000000001',email:'alice@fixture.invalid',token:'synthetic-fixture-mail-token'})]);
class FixturePool{
 constructor(config){if(!config.connectionString?.startsWith('postgresql://orbit_auth_app:fixture-only@auth-database.invalid/'))throw new Error('Fixture refuses any non-auth or real database.');}
 on(){return this;}
 async query(input,parameters){
  const result=await db.query(typeof input==='string'?input:input.text,parameters);
  if(process.env.ORBIT_AUTH_FIXTURE_MAILBOX&&/insert into "orbit_auth"\."mail_outbox"/i.test(typeof input==='string'?input:input.text)){
   for(const row of result.rows)if(row.payload)mailbox.push(row.payload);
   await writeFile(process.env.ORBIT_AUTH_FIXTURE_MAILBOX,JSON.stringify(mailbox),{mode:0o600});
  }
  return {...result,rowCount:result.affectedRows,rows:input.rowMode==='array'?result.rows.map(row=>result.fields.map(field=>row[field.name])):result.rows};
 }
 async connect(){return {query:this.query.bind(this),release(){},on(){},removeListener(){}};}
 async end(){
  if(process.env.ORBIT_AUTH_FIXTURE_MAIL_RESULT)await writeFile(process.env.ORBIT_AUTH_FIXTURE_MAIL_RESULT,JSON.stringify((await db.query('select status,attempts,payload from orbit_auth.mail_outbox')).rows),{flag:'wx',mode:0o600});
  await db.close();
 }
}
const require=createRequire(import.meta.url);
require('pg').Pool=FixturePool;
if(process.env.ORBIT_AUTH_FIXTURE_MAIL_SEED==='1')require('nodemailer').createTransport=nodemailer.createTransport=()=>({close(){},async sendMail(mail){
 if(process.env.ORBIT_AUTH_FIXTURE_MAIL_FAILURE==='1')throw new Error('Synthetic SMTP failure.');
 return {accepted:mail.to.map(item=>item.address)};
}});
// No mail, telemetry, OAuth or identity-provider network calls in this fixture.
globalThis.fetch=async()=>{throw new Error('Unexpected external network in self-hosted authentication fixture.');};
