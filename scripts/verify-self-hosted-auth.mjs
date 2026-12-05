import assert from 'node:assert/strict';
import {spawn, execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
const port='5197',origin='http://localhost:'+port;
const fixture=fileURLToPath(new URL('../tests/fixtures/self-hosted-auth-provider.mjs',import.meta.url));
const fixtureEnv={...process.env,NODE_OPTIONS:`--import ${JSON.stringify(fixture)}`,ORBIT_AUTH_FIXTURE:'1',ORBIT_AUTH_PROVIDER:'self-hosted',
 ORBIT_AUTH_SECRET:'isolated-production-fixture-secret-32-characters',ORBIT_APP_ORIGIN:origin,
 ORBIT_ALLOWED_USER_IDS:'00000000-0000-4000-8000-000000000001,00000000-0000-4000-8000-000000000003',
 ORBIT_AUTH_DATABASE_URL:'postgresql://orbit_auth_app:fixture-only@auth-database.invalid/orbit',ORBIT_AUTH_DATABASE_CA:'',
 ORBIT_DATABASE_URL:'postgresql://orbit_app:fixture-only@learning-database.invalid/orbit',ORBIT_DATABASE_CA:'',
 NEXT_PUBLIC_SUPABASE_URL:'https://never-used.invalid',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'never-used-publishable-fixture',SUPABASE_STORAGE_SECRET_KEY:'never-used-storage-fixture-secret',
 ORBIT_PUBLIC_SIGNUP_ENABLED:'1',ORBIT_EMAIL_SIGNUP_ENABLED:'1',ORBIT_GITHUB_LOGIN_ENABLED:'1',ORBIT_WORKER_ENABLED:'0'};
const child=spawn(process.execPath,[fileURLToPath(new URL('./run-standalone.mjs',import.meta.url)),'start','--hostname','127.0.0.1','--port',port],{
 env:fixtureEnv,stdio:['ignore','pipe','pipe'],
});
let output='';child.stdout.on('data',value=>{output+=value;});child.stderr.on('data',value=>{output+=value;});
const exit=once(child,'exit');
const request=(path,init={})=>fetch(origin+path,{redirect:'manual',...init});
const post=(values,cookie='',headers={})=>request('/auth/session',{method:'POST',headers:{origin,cookie,...headers},body:new URLSearchParams(values)});
const cookie=response=>response.headers.getSetCookie().map(value=>value.split(';')[0]).join('; ');
try{
 await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{clearInterval(poll);reject(new Error('Fixture server did not start: '+output));},25000);
  const poll=setInterval(()=>{if(output.includes('Ready in')){clearInterval(poll);clearTimeout(timer);resolve();}else if(child.exitCode!==null){clearInterval(poll);clearTimeout(timer);reject(new Error(output));}},100);
 });
 assert.equal((await request('/api/auth/ok')).status,200);
 for(const path of ['/api/workspace','/api/jobs'])assert.equal((await request(path,{headers:{'oai-authenticated-user-id':'00000000-0000-4000-8000-000000000001'}})).status,401);
 assert.equal((await post({},'',{origin:'https://evil.invalid'})).status,403);
 const signin=await request('/signin');assert.equal(signin.status,200);assert.match(await signin.text(),/Welcome back/);
 const password='Local auth fixture password only!';
 const login=await post({email:'alice@fixture.invalid',password,return_to:'/setup/verify'});assert.match(login.headers.get('location'),/\/auth\/complete/);
 const session=cookie(login);assert.match(session,/orbit-auth.session_token=/);
 const completion=await request('/auth/complete?return_to=%2Fsetup%2Fverify',{headers:{cookie:session}});assert.equal(completion.headers.get('location'),origin+'/setup/verify');
 const verified=await request('/setup/verify',{headers:{cookie:session}});assert.equal(verified.status,200);assert.match(await verified.text(),/data-account-verified="true"/);
 const member=await request('/api/auth/get-session',{headers:{cookie:session}});assert.equal((await member.json()).user.email,'alice@fixture.invalid');assert.match(member.headers.get('cache-control'),/no-store/);
 console.log('PASS: built Next form → real Better Auth password check → private SQL session → account-verified page');
 for(const [email,pass] of [['unverified@fixture.invalid',password],['alice@fixture.invalid','wrong-password']])assert.match((await post({email,password:pass})).headers.get('location'),/error=invalid/);
 // Public flag cannot bypass the explicitly closed, not-yet-migrated flows.
 for(const path of ['/signup','/forgot-password'])assert.doesNotMatch(await(await request(path)).text(),/class="auth-email-form"/);
 assert.equal((await request('/api/auth/sign-up/email',{method:'POST'})).status,404);
 assert.equal((await request('/api/auth/update-user',{method:'POST'})).status,404);
 const logout=await post({action:'signout'},session);assert.match(logout.headers.get('location'),/error=signed-out/);
 assert.equal(await(await request('/api/auth/get-session',{headers:{cookie:session}})).json(),null);
 const stale=await request('/setup/verify',{headers:{cookie:session}});assert.equal(stale.status,307);
 console.log('PASS: verification/route guards, closed public flows, server-side sign-out and revoked-cookie rejection');
 const directory=await promisify(execFile)(process.execPath,['--experimental-strip-types','--input-type=module','-e',
  "import {publicWorkerOwners} from './lib/server/public-worker-owners.ts'; const owners=await publicWorkerOwners(process.env,new AbortController().signal);console.log(JSON.stringify(owners.sort()));"],{env:fixtureEnv,timeout:20000});
 assert.deepEqual(JSON.parse(directory.stdout.trim()),['00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002']);
 console.log('PASS: background account discovery reads our own verified SQL directory without Supabase');
 console.log('No hosted identity service, real account or learning record was used. Fixture database was disposable.');
}finally{child.kill('SIGTERM');await exit;}
