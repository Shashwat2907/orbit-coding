import {test} from 'node:test';
import type {NextRequest} from 'next/server';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {drizzle} from 'drizzle-orm/pglite';
import {drizzleAdapter} from 'better-auth/adapters/drizzle';
import {createSelfHostedAuth} from '../lib/auth/self-hosted-core.ts';
import {selfHostedAuthSchema} from '../lib/auth/self-hosted-schema.ts';
import {AuthMailOutbox,type AuthMailSql,type MailDelivery} from '../lib/auth/mail-outbox.ts';
import {authMailConfiguration,resendMailConfiguration} from '../lib/auth/mail-config.ts';
import {selfHostedRegisterForm,selfHostedConfirmation,selfHostedPasswordForm,validResetToken} from '../lib/auth/self-hosted-public.ts';
import {selfHostedSessionForm} from '../lib/auth/self-hosted-http.ts';
import {passwordRecoveryAvailable} from '../lib/auth/provider.ts';
import {resendAuthMailSender} from '../lib/auth/mail-resend.ts';
import {moduleAt} from './fixtures/module-at.ts';
const origin='http://localhost:5197',password='New public fixture password!';
const env={ORBIT_AUTH_PROVIDER:'self-hosted',ORBIT_APP_ORIGIN:origin,ORBIT_AUTH_SECRET:'public-auth-test-secret-with-32-random-characters',ORBIT_PUBLIC_SIGNUP_ENABLED:'1',ORBIT_EMAIL_SIGNUP_ENABLED:'1',ORBIT_AUTH_MAIL_WORKER_ENABLED:'1',ORBIT_SMTP_HOST:'smtp.fixture.invalid',ORBIT_SMTP_PORT:'587',ORBIT_SMTP_SECURITY:'starttls',ORBIT_SMTP_USER:'fixture',ORBIT_SMTP_PASSWORD:'fixture-only-smtp-secret',ORBIT_MAIL_FROM:'orbit@fixture.invalid'};
const cookie=(r:Response)=>r.headers.getSetCookie().map(value=>value.split(';')[0]).join('; ');
const link=(m:MailDelivery)=>m.text.match(/http[^\s]+/)![0];
async function setup(){
 const db=new PGlite();await db.exec(await readFile(new URL('../lib/server/self-hosted-auth.sql',import.meta.url),'utf8'));await db.exec('set role orbit_auth_app');
 const makeAuth=(settings:Record<string,string|undefined>=env)=>createSelfHostedAuth(settings,drizzleAdapter(drizzle(db,{schema:selfHostedAuthSchema}),{provider:'pg',schema:selfHostedAuthSchema,transaction:true}));
 const auth=makeAuth(),getAuth=async()=>auth;
 const request=(values:Record<string,string>,cookies='',headers:Record<string,string>={})=>new Request(origin+'/auth/register',{method:'POST',headers:{origin,cookie:cookies,...headers},body:new URLSearchParams(values)});
 const register=(email='new@fixture.invalid',extra:Record<string,string>={})=>selfHostedRegisterForm(request({email,password,confirm:password,privacy:'accepted',...extra}),env,getAuth);
 const mails:MailDelivery[]=[],outbox=new AuthMailOutbox(db as unknown as AuthMailSql,origin);
 const drain=()=>outbox.deliver(async mail=>{mails.push(mail);},new AbortController().signal);
 const signin=(pass=password,email='new@fixture.invalid')=>selfHostedSessionForm(request({email,password:pass}),env,getAuth);
 return {db,auth,getAuth,request,register,mails,outbox,drain,signin,makeAuth};
}
test('public signup queues verification atomically; confirmation grants no login; duplicate signup preserves the account',async()=>{
 const f=await setup();try{
  assert.match((await f.register()).headers.get('location')!,/status=sent/);
  const before=(await f.db.query<{id:string;email_verified:boolean}>('select * from orbit_auth.users')).rows[0];
  assert.equal(before.email_verified,false);assert.match(before.id,/^[a-f0-9-]{36}$/);
  assert.equal((await f.db.query('select * from orbit_auth.sessions')).rows.length,0);
  await f.drain();const confirm=await selfHostedConfirmation(new Request(link(f.mails[0])+'&callbackURL=https://evil.invalid'),env,f.getAuth);
  assert.equal(confirm.headers.get('location'),origin+'/signin?status=verified');assert.equal(confirm.headers.getSetCookie().length,0);
  const login=await f.signin();assert.match(cookie(login),/orbit-auth.session_token=/);
  assert.match((await f.register('new@fixture.invalid',{password:'An attacker different password!',confirm:'An attacker different password!'})).headers.get('location')!,/status=sent/);
  assert.equal((await f.db.query('select * from orbit_auth.users')).rows.length,1);
  assert.equal((await f.auth.api.getSession({headers:new Headers({cookie:cookie(login)})}))?.user.id,before.id);
  assert.match((await f.signin()).headers.get('location')!,/\/auth\/complete/);
  const replay=await selfHostedConfirmation(new Request(link(f.mails[0])),env,f.getAuth);assert.equal(replay.headers.getSetCookie().length,0);
 }finally{await f.db.close();}
});
test('a one-use reset link changes the password, hides the token in an HttpOnly cookie and revokes all sessions',async()=>{
 const f=await setup();try{
  await f.register();await f.drain();await selfHostedConfirmation(new Request(link(f.mails[0])),env,f.getAuth);
  const old=cookie(await f.signin());
  await f.register('new@fixture.invalid',{action:'recover'});await f.drain();
  const resetMail=f.mails.find(mail=>mail.subject.includes('Reset'))!;
  const handoff=await selfHostedConfirmation(new Request(link(resetMail)),env,f.getAuth);
  assert.equal(handoff.headers.get('location'),origin+'/reset-password');assert.match(handoff.headers.getSetCookie()[0],/HttpOnly/);
  const resetCookie=cookie(handoff),replacement='A replacement fixture password!';
  const result=await selfHostedPasswordForm(f.request({password:replacement,confirm:replacement},resetCookie+'; '+old),env,f.getAuth);
  assert.equal(result.headers.get('location'),origin+'/signin?status=changed');
  assert.equal(await f.auth.api.getSession({headers:new Headers({cookie:old})}),null);
  assert.match((await f.signin()).headers.get('location')!,/error=invalid/);
  assert.match((await f.signin(replacement)).headers.get('location')!,/\/auth\/complete/);
  const again=await selfHostedPasswordForm(f.request({password,confirm:password},resetCookie),env,f.getAuth);
  assert.match(again.headers.get('location')!,/status=expired/);
  assert.equal((await f.db.query('select * from orbit_auth.sessions')).rows.length,1);
  const unknown=await f.register('unknown@fixture.invalid',{action:'recover'});assert.match(unknown.headers.get('location')!,/status=sent/);
  assert.equal((await f.db.query("select * from orbit_auth.mail_outbox where status='pending'")).rows.length,0);
  await f.register('new@fixture.invalid',{action:'recover'});await f.drain();
  const expiredMail=f.mails.filter(mail=>mail.subject.includes('Reset')).at(-1)!;
  await f.db.exec("update orbit_auth.verifications set expires_at=now()-interval '1 second' where identifier like 'reset-password:%'");
  assert.match((await selfHostedConfirmation(new Request(link(expiredMail)),env,f.getAuth)).headers.get('location')!,/status=expired/);
 }finally{await f.db.close();}
});
test('delivery failure persists across worker recreation, then retries and redacts sent/expired tokens',async()=>{
 const f=await setup();try{
  await f.register();const first=await f.outbox.deliver(async()=>{throw new Error('smtp credentials must not escape');},new AbortController().signal);
  assert.equal(first.retried,1);
  await f.db.exec("update orbit_auth.mail_outbox set next_at=now()-interval '1 second'");
  const restarted=new AuthMailOutbox(f.db as unknown as AuthMailSql,origin);
  assert.equal((await restarted.deliver(async mail=>{f.mails.push(mail);},new AbortController().signal)).sent,1);
  assert.equal((await f.db.query<{payload:unknown}>('select payload from orbit_auth.mail_outbox')).rows[0].payload,null);
  await f.register('expired@fixture.invalid');await f.db.exec("update orbit_auth.mail_outbox set expires_at=now()-interval '1 second' where status='pending'");
  let called=false;await restarted.deliver(async()=>{called=true;},new AbortController().signal);assert.equal(called,false);
  assert.equal((await f.db.query("select * from orbit_auth.mail_outbox where status='failed' and payload is null")).rows.length,1);
 }finally{await f.db.close();}
});
test('concurrent workers claim different mail and can recover a crashed lease',async()=>{
 const f=await setup();try{
  await f.register('first@fixture.invalid');await f.register('second@fixture.invalid');
  const send=async(mail:MailDelivery)=>{f.mails.push(mail);};
  await Promise.all([f.outbox.deliver(send,new AbortController().signal,1),f.outbox.deliver(send,new AbortController().signal,1)]);
  assert.deepEqual(new Set(f.mails.map(mail=>mail.to)),new Set(['first@fixture.invalid','second@fixture.invalid']));
  await f.register('crashed@fixture.invalid');await f.db.exec("update orbit_auth.mail_outbox set status='sending',claim=gen_random_uuid(),claimed_until=now()-interval '1 second',attempts=1 where status='pending'");
  assert.equal((await f.drain()).sent,1);
  assert.equal((await f.db.query<{attempts:number}>("select attempts from orbit_auth.mail_outbox where attempts=2")).rows.length,1);
 }finally{await f.db.close();}
});
test('failed queue insertion rolls signup back; unsafe input, missing sender, stale tokens and cross-site posts fail safely',async()=>{
 const f=await setup();try{
  await f.db.exec('reset role;alter table orbit_auth.mail_outbox add constraint synthetic_failure check(false);set role orbit_auth_app');
  assert.match((await f.register()).headers.get('location')!,/status=unavailable/);
  assert.equal((await f.db.query('select * from orbit_auth.users')).rows.length,0);
  assert.equal((await f.db.query('select * from orbit_auth.accounts')).rows.length,0);
  assert.equal((await selfHostedRegisterForm(f.request({email:'new@fixture.invalid'},'',{origin:'https://evil.invalid'}),env,f.getAuth)).status,403);
 }finally{await f.db.close();}
 const g=await setup();try{
  const closed=await selfHostedRegisterForm(g.request({email:'new@fixture.invalid'}),{...env,ORBIT_SMTP_PASSWORD:''},g.getAuth);assert.match(closed.headers.get('location')!,/status=closed/);
  assert.equal(await validResetToken('forged-but-long-enough-token',env,g.getAuth),false);
  const bad=await selfHostedConfirmation(new Request(origin+'/auth/confirm?kind=verify&token=forged'),env,g.getAuth);assert.match(bad.headers.get('location')!,/status=expired/);
  for(const settings of [{ORBIT_SMTP_SECURITY:'none'},{ORBIT_MAIL_FROM:'victim@example.com\r\nBcc:other@example.com'},{ORBIT_SMTP_HOST:'smtp://user:password@example.com'}])assert.throws(()=>authMailConfiguration({...env,...settings}));
 }finally{await g.db.close();}
});

test('daily SMTP attempt cap is durable and bounds concurrent/restarted senders',async()=>{
 const f=await setup();try{
  await f.register('first@fixture.invalid');await f.register('second@fixture.invalid');
  let sends=0;const outbox=new AuthMailOutbox(f.db as unknown as AuthMailSql,origin,1);
  const send=async()=>{sends++;};
  const results=await Promise.all([outbox.deliver(send,new AbortController().signal,1),new AuthMailOutbox(f.db as unknown as AuthMailSql,origin,1).deliver(send,new AbortController().signal,1)]);
  assert.equal(sends,1);assert.equal(results.reduce((n,r)=>n+r.sent,0),1);assert.equal(results.reduce((n,r)=>n+r.quotaLimited,0),1);
  assert.equal((await f.db.query<{used:number}>('select used from orbit_auth.mail_delivery_budget')).rows[0].used,1);
  assert.equal((await new AuthMailOutbox(f.db as unknown as AuthMailSql,origin,1).deliver(async()=>{sends++;},new AbortController().signal)).sent,0);
  assert.equal(sends,1);
 }finally{await f.db.close();}
});


test('the private website resets the existing account through the outbox while signup remains closed',async()=>{
 const f=await setup();
 try{
  await f.register();await f.drain();await selfHostedConfirmation(new Request(link(f.mails[0])),env,f.getAuth);
  const owner=(await f.db.query<{id:string}>('select id from orbit_auth.users')).rows[0].id;
  const settings={...env, ORBIT_ALLOWED_USER_IDS:owner, ORBIT_PUBLIC_SIGNUP_ENABLED:'0',
   ORBIT_EMAIL_SIGNUP_ENABLED:'0', ORBIT_AUTH_MAIL_WORKER_ENABLED:'0', ORBIT_PASSWORD_RECOVERY_ENABLED:'1',
   ORBIT_SMTP_PASSWORD:'', ORBIT_MAIL_FROM:'', RESEND_API_KEY:'re_local_fixture_send'};
  assert.equal(passwordRecoveryAvailable(settings),true);
  assert.equal(passwordRecoveryAvailable({...settings,RESEND_API_KEY:''}),false);
  assert.equal(passwordRecoveryAvailable({...settings,ORBIT_PASSWORD_RECOVERY_ENABLED:'0'}),false);
  const getAuth=async()=>f.makeAuth(settings);
  const scheduled:(()=>Promise<void>)[]=[],sent: {idempotencyKey:string|null;to:string[];text:string}[]=[];
  const send=resendAuthMailSender(resendMailConfiguration(settings)!,new AbortController().signal,async(url,options)=>{
   assert.equal(url,'https://api.resend.com/emails');
   assert.equal(options?.redirect,'error');
   const headers=new Headers(options?.headers),body=JSON.parse(String(options?.body));
   assert.equal(headers.get('authorization'),'Bearer '+settings.RESEND_API_KEY);
   assert.equal(body.from,'Orbit <onboarding@resend.dev>');
   sent.push({idempotencyKey:headers.get('Idempotency-Key'),to:body.to,text:body.text});
   return new Response(null,{status:202});
  });
  const route=moduleAt<typeof import('../app/auth/register/route.ts')>('app/auth/register/route.ts',{
   'next/server':{after:(task:()=>Promise<void>)=>scheduled.push(task)},
   '@/lib/supabase/clients':{},
   '@/lib/auth/policy':{},
   '@/lib/auth/provider':{authProvider:()=> 'self-hosted'},
   '@/lib/auth/self-hosted-public':{selfHostedRegisterForm},
   '@/lib/auth/mail-config':{hostedPasswordRecoveryAvailable:passwordRecoveryAvailable},
   '@/lib/auth/self-hosted-node':{selfHostedAuth:getAuth,deliverAuthMail:(signal:AbortSignal)=>f.outbox.deliver(send,signal)},
   zod:{},
  },{process:{env:settings},AbortSignal,Request,console});
  const signup=await route.POST(f.request({email:'other@fixture.invalid',password,confirm:password,privacy:'accepted'}) as NextRequest);
  assert.match(signup.headers.get('location')!,/\/signup\?status=closed$/);
  assert.equal(scheduled.length,0);
  const session=cookie(await selfHostedSessionForm(f.request({email:'new@fixture.invalid',password}),settings,getAuth));
  const queued=await route.POST(f.request({action:'recover',email:'NEW@FIXTURE.INVALID'}) as NextRequest);
  assert.equal(queued.status,303);
  assert.equal(queued.headers.get('location'),origin+'/forgot-password?status=sent');
  assert.equal(sent.length,0);
  await scheduled.shift()!();
  assert.equal(sent.length,1);
  assert.deepEqual(sent[0].to,['new@fixture.invalid']);
  assert.match(sent[0].idempotencyKey||'',/^orbit-auth\/[\da-f-]{36}$/);
  const url=sent[0].text.match(/http[^\s]+/)![0];
  const disabled=await selfHostedConfirmation(new Request(url),{...settings,ORBIT_PASSWORD_RECOVERY_ENABLED:'0'},getAuth);
  assert.match(disabled.headers.get('location')!,/\/forgot-password\?status=closed$/);
  const handoff=await selfHostedConfirmation(new Request(url),settings,getAuth);
  assert.equal(handoff.headers.get('location'),origin+'/reset-password');
  const newPassword='Private reset fixture replacement!';
  const result=await selfHostedPasswordForm(f.request({password:newPassword,confirm:newPassword},cookie(handoff)),settings,getAuth);
  assert.match(result.headers.get('location')!,/\/signin\?status=changed$/);
  assert.equal(await (await getAuth()).api.getSession({headers:new Headers({cookie:session})}),null);
  assert.match((await selfHostedSessionForm(f.request({email:'new@fixture.invalid',password:newPassword}),settings,getAuth)).headers.get('location')!,/\/auth\/complete/);
  const unknown=await route.POST(f.request({action:'recover',email:'other@fixture.invalid'}) as NextRequest);
  assert.equal(unknown.headers.get('location'),queued.headers.get('location'));
  await scheduled.shift()!();
  assert.equal(sent.length,1);
  assert.equal((await f.db.query('select id from orbit_auth.users')).rows.length,1);
 }finally{await f.db.close();}
});
