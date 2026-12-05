import assert from 'node:assert/strict';
import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
const directory=await mkdtemp(join(tmpdir(),'orbit-public-auth-')),origin='http://localhost:5196';
const fixture=fileURLToPath(new URL('../tests/fixtures/self-hosted-auth-provider.mjs',import.meta.url));
const fixtureEnv={...process.env,NODE_OPTIONS:`--import ${JSON.stringify(fixture)}`,ORBIT_AUTH_FIXTURE:'1',ORBIT_AUTH_PROVIDER:'self-hosted',
 ORBIT_APP_ORIGIN:origin,ORBIT_AUTH_SECRET:'isolated-public-auth-secret-with-at-least-32-characters',ORBIT_ALLOWED_USER_IDS:'',
 ORBIT_AUTH_DATABASE_URL:'postgresql://orbit_auth_app:fixture-only@auth-database.invalid/orbit',ORBIT_AUTH_DATABASE_CA:'',
 ORBIT_DATABASE_URL:'postgresql://orbit_app:fixture-only@learning-database.invalid/orbit',ORBIT_DATABASE_CA:'',
 CREDENTIAL_KEY:Buffer.alloc(32,1).toString('base64'),NEXT_PUBLIC_SUPABASE_URL:'https://never-used.invalid',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'never-used-publishable-fixture',SUPABASE_STORAGE_SECRET_KEY:'never-used-storage-fixture-secret',
 ORBIT_PUBLIC_SIGNUP_ENABLED:'1',ORBIT_EMAIL_SIGNUP_ENABLED:'1',ORBIT_GITHUB_LOGIN_ENABLED:'1',ORBIT_WORKER_ENABLED:'0',
 ORBIT_AUTH_MAIL_WORKER_ENABLED:'1',ORBIT_SMTP_HOST:'smtp.fixture.invalid',ORBIT_SMTP_PORT:'587',ORBIT_SMTP_USER:'fixture',ORBIT_SMTP_PASSWORD:'synthetic-smtp-password',ORBIT_MAIL_FROM:'orbit@fixture.invalid',
 ORBIT_AUTH_FIXTURE_MAILBOX:join(directory,'mailbox.json')};
const child=spawn(process.execPath,[fileURLToPath(new URL('./run-standalone.mjs',import.meta.url)),'start','--hostname','127.0.0.1','--port','5196'],{env:fixtureEnv,stdio:['ignore','pipe','pipe']});
let output='';child.stdout.on('data',value=>{output+=value;});child.stderr.on('data',value=>{output+=value;});const exit=once(child,'exit');
const request=(path,init={})=>fetch(origin+path,{redirect:'manual',...init});
const post=(path,values,cookie='')=>request(path,{method:'POST',headers:{origin,cookie},body:new URLSearchParams(values)});
const cookie=response=>response.headers.getSetCookie().map(value=>value.split(';')[0]).join('; ');
const messages=async()=>JSON.parse(await readFile(fixtureEnv.ORBIT_AUTH_FIXTURE_MAILBOX,'utf8'));
const confirmation=mail=>'/auth/confirm?'+new URLSearchParams({kind:mail.kind,token:mail.token});
try{
 await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{clearInterval(poll);reject(new Error('Fixture server did not start: '+output));},25000);
  const poll=setInterval(()=>{if(output.includes('Ready in')){clearInterval(poll);clearTimeout(timer);resolve();}else if(child.exitCode!==null){clearInterval(poll);clearTimeout(timer);reject(new Error(output));}},100);
 });
 const signup=await request('/signup');assert.equal(signup.status,200);assert.match(await signup.text(),/class="auth-email-form"/);
 const password='New production fixture password!';
 assert.match((await post('/auth/register',{email:'new@fixture.invalid',password,confirm:password,privacy:'accepted'})).headers.get('location'),/status=sent/);
 const first=(await messages())[0];assert.equal(first.kind,'verify');
 assert.match((await request(confirmation(first))).headers.get('location'),/status=verified/);
 const login=await post('/auth/session',{email:'new@fixture.invalid',password,return_to:'/setup/verify'});assert.match(login.headers.get('location'),/\/auth\/complete/);const session=cookie(login);
 const verified=await request('/setup/verify',{headers:{cookie:session}});assert.match(await verified.text(),/data-account-verified="true"/);
 assert.match(await(await request('/signup?status=sent')).text(),/Resend confirmation/);
 assert.match((await post('/auth/register',{action:'recover',email:'new@fixture.invalid'})).headers.get('location'),/status=sent/);
 const reset=(await messages()).find(mail=>mail.kind==='reset');assert(reset);
 const handoff=await request(confirmation(reset));assert.equal(handoff.headers.get('location'),origin+'/reset-password');const resetCookie=cookie(handoff);
 assert(!handoff.headers.get('location').includes(reset.token));
 const page=await request('/reset-password',{headers:{cookie:resetCookie}});assert.equal(page.status,200);const html=await page.text();assert.match(html,/Choose a new password/);assert(!html.includes(reset.token));
 const changed='Replacement production fixture password!';assert.match((await post('/auth/password',{password:changed,confirm:changed},resetCookie+'; '+session)).headers.get('location'),/status=changed/);
 assert.equal(await(await request('/api/auth/get-session',{headers:{cookie:session}})).json(),null);
 assert.match((await post('/auth/session',{email:'new@fixture.invalid',password:changed})).headers.get('location'),/\/auth\/complete/);
 assert.match((await request(confirmation(reset))).headers.get('location'),/status=expired/);
 assert.doesNotMatch(await(await request('/signup')).text(),/Continue with GitHub/);
 assert.equal((await request('/api/auth/sign-up/email',{method:'POST'})).status,404);
 console.log('PASS: built signup → queued verification → verified sign-in → reset handoff/form → new password → old-session rejection');
 for(const failed of [false,true]){
  const report=join(directory,failed?'worker-failed.json':'worker-sent.json');
  let status=0,workerOutput='';
  try{const result=await promisify(execFile)(process.execPath,['.worker/auth-mail.mjs','--once'],{env:{...fixtureEnv,ORBIT_AUTH_FIXTURE_MAIL_SEED:'1',ORBIT_AUTH_FIXTURE_MAIL_RESULT:report,ORBIT_AUTH_FIXTURE_MAIL_FAILURE:failed?'1':'0'},timeout:25000});workerOutput=result.stdout+result.stderr;}
  catch(error){status=error.code;workerOutput=(error.stdout||'')+(error.stderr||'');}
  assert.equal(status,failed?1:0,workerOutput);
  const rows=JSON.parse(await readFile(report,'utf8'));assert.equal(rows.length,1);assert.equal(rows[0].status,failed?'pending':'sent');assert.equal(rows[0].attempts,1);assert.equal(rows[0].payload===null,!failed);
 }
 console.log('PASS: built standalone mail worker sends/redacts jobs, retains failed jobs and exits unsuccessfully on delivery failure');
 console.log('Disposable SQL and synthetic messages only; no real user, provider email, hosted schema or learning record was changed.');
 if(process.argv.includes('--preview')){
  console.log('Synthetic auth preview ready at '+origin+'/signup?status=sent');
  await new Promise(resolve=>{process.once('SIGTERM',resolve);process.once('SIGINT',resolve);});
 }
}finally{child.kill('SIGTERM');await exit;await rm(directory,{recursive:true,force:true});}
