import {hashPassword} from 'better-auth/crypto';
import type {SqlTransaction} from '../server/postgres-repository.ts';
import {checkPrivateDatabaseTarget} from './database-target.mjs';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type Env=Record<string,string|undefined>;
type OwnerInput={mode:'create'|'reset';email:string;name?:string;password:string};
export class PrivateOwnerInputError extends Error {
 readonly field:'mode'|'email'|'name'|'password';
 constructor(field:'mode'|'email'|'name'|'password',message:string){super(message);this.field=field;}
}
export function validatePrivateOwnerInput(input:OwnerInput){
 const email=input.email.trim().toLowerCase(),name=(input.name||'Orbit owner').trim();
 if(!['create','reset'].includes(input.mode))throw new PrivateOwnerInputError('mode','Choose account creation or recovery.');
 if(!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)throw new PrivateOwnerInputError('email','Enter a complete email address, such as name@example.com.');
 if(!name||name.length>100)throw new PrivateOwnerInputError('name','Enter a display name between 1 and 100 characters.');
 if(input.password.length<12||input.password.length>1024)throw new PrivateOwnerInputError('password','Your password must contain between 12 and 1,024 characters. Spaces are allowed.');
 return {...input,email,name};
}

/** Operator-only provisioning. Never called by an HTTP route or normal startup. */
export function privateOwnerConfiguration(env:Env){
 const owner=(env.ORBIT_ALLOWED_USER_IDS||'').trim();
 if(env.ORBIT_AUTH_PROVIDER!=='self-hosted'||!uuid.test(owner)||(env.ORBIT_WORKER_USER_IDS||'').trim()!==owner
  ||['ORBIT_PUBLIC_SIGNUP_ENABLED','ORBIT_EMAIL_SIGNUP_ENABLED','ORBIT_GITHUB_LOGIN_ENABLED','ORBIT_AUTH_MAIL_WORKER_ENABLED'].some(key=>env[key]&&env[key]!=='0')){
  throw new Error('Private account setup requires self-hosted authentication, exactly one owner and closed public flows.');
 }
 const targets:URL[]=[];
 for(const [key,role] of [['ORBIT_DATABASE_URL','orbit_app'],['ORBIT_AUTH_DATABASE_URL','orbit_auth_app']]){
  let url:URL;try{url=new URL(env[key]||'');}catch{throw new Error('Configure the independently owned database before account setup.');}
  checkPrivateDatabaseTarget(url,env);
  if(!['postgres:','postgresql:'].includes(url.protocol)||!url.hostname||!url.password||decodeURIComponent(url.username)!==role
   ||url.hash||[...url.searchParams.keys()].some(key=>key!=='sslmode')
   ||(url.searchParams.has('sslmode')&&url.searchParams.get('sslmode')!=='verify-full'))throw new Error('Configure the separate restricted logins with verified database TLS.');
  targets.push(url);
 }
 const [learning,auth]=targets;
 if(learning.hostname!==auth.hostname||(learning.port||'5432')!==(auth.port||'5432')||learning.pathname!==auth.pathname||learning.pathname==='/')throw new Error('Account setup requires the same owned PostgreSQL database as the workspace.');
 return owner;
}

/** The caller supplies a dedicated auth connection. All mutations roll back together. */
export async function provisionPrivateOwner(sql:SqlTransaction,env:Env,input:OwnerInput){
 const owner=privateOwnerConfiguration(env),{email,name}=validatePrivateOwnerInput(input);
 const password=await hashPassword(input.password);
 await sql.query('begin');
 try{
  // Serialize setup/recovery across operator processes and concurrent directory writes.
  await sql.query('lock table orbit_auth.users in share row exclusive mode');
  const users=(await sql.query<{id:string;email:string;email_verified:boolean}>('select id,email,email_verified from orbit_auth.users order by id limit 2')).rows;
  if(input.mode==='create'){
   if(users.length)throw new Error('Account setup is closed because an account already exists. Use private recovery for its existing owner.');
   // This is trust established by the server operator, not a claim of email delivery.
   await sql.query('insert into orbit_auth.users(id,name,email,email_verified,created_at,updated_at) values($1,$2,$3,true,now(),now())',[owner,name,email]);
   await sql.query("insert into orbit_auth.accounts(account_id,provider_id,user_id,password,created_at,updated_at) values($1,'credential',$2,$3,now(),now())",[owner,owner,password]);
  }else{
   if(users.length!==1||users[0].id!==owner||users[0].email!==email||!users[0].email_verified)throw new Error('Recovery requires the exact existing private owner and email. No account was changed.');
   const accounts=(await sql.query<{id:string}>("select id from orbit_auth.accounts where user_id=$1 and provider_id='credential'",[owner])).rows;
   if(accounts.length!==1)throw new Error('Recovery requires one existing password account. No account was changed.');
   await sql.query('update orbit_auth.accounts set password=$1,updated_at=now() where id=$2',[password,accounts[0].id]);
   await sql.query('delete from orbit_auth.sessions where user_id=$1',[owner]);
   // There is one operator-provisioned identity; invalidate pending reset/verification tokens.
   await sql.query('delete from orbit_auth.verifications');
  }
  await sql.query('commit');
  return {owner,mode:input.mode};
 }catch(error){await sql.query('rollback').catch(()=>{});throw error;}
}
