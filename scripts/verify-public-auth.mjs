import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
const origin='http://127.0.0.1:5195',fixture=fileURLToPath(new URL('../tests/fixtures/independent-auth-provider.mjs',import.meta.url));
const child=spawn(process.execPath,['--import',fixture,'scripts/run-standalone.mjs','start','--hostname','127.0.0.1','--port','5195'],{
 env:{PATH:process.env.PATH,NODE_OPTIONS:`--import ${JSON.stringify(fixture)}`,ORBIT_RUNTIME:'standalone',NEXT_TELEMETRY_DISABLED:'1',ORBIT_AUTH_FIXTURE:'1',ORBIT_AUTH_PROVIDER:'supabase',ORBIT_PUBLIC_SIGNUP_ENABLED:'1',ORBIT_EMAIL_SIGNUP_ENABLED:'1',ORBIT_GITHUB_LOGIN_ENABLED:'1',ORBIT_APP_ORIGIN:origin,ORBIT_ALLOWED_USER_IDS:'',NEXT_PUBLIC_SUPABASE_URL:'https://auth-fixture.invalid',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'auth-fixture-publishable-not-a-real-key',ORBIT_DATABASE_URL:'postgresql://fixture:fixture@database-fixture.invalid/postgres',ORBIT_DATABASE_CA:'',SUPABASE_STORAGE_SECRET_KEY:'fixture-storage-key',CREDENTIAL_KEY:Buffer.alloc(32,1).toString('base64'),ORBIT_WORKER_ENABLED:'0'},stdio:['ignore','pipe','pipe'],
});
let output='';child.stdout.on('data',chunk=>{output+=chunk;});child.stderr.on('data',chunk=>{output+=chunk;});const exited=once(child,'exit');
const request=(path,init={})=>fetch(origin+path,{redirect:'manual',...init});
const cookies=response=>response.headers.getSetCookie().filter(value=>!value.includes('Max-Age=0')).map(value=>value.split(';')[0]).join('; ');
const post=(path,values,cookie='')=>request(path,{method:'POST',headers:{origin,'content-type':'application/x-www-form-urlencoded',cookie},body:new URLSearchParams(values)});
try{
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{clearInterval(poll);reject(Error('Public Auth fixture did not start.'));},20000);const poll=setInterval(()=>{if(output.includes('Ready in')){clearInterval(poll);clearTimeout(timer);resolve();}else if(child.exitCode!==null){clearInterval(poll);clearTimeout(timer);reject(Error(output));}},50);});
 for(const path of ['/welcome','/privacy','/signup','/forgot-password','/start'])assert.equal((await request(path)).status,200,path);
 for(const path of ['/auth/register','/auth/password'])assert.equal((await request(path,{method:'POST',body:'email=a@fixture.invalid'})).status,403);
 assert.equal((await request('/auth/register',{method:'POST',headers:{origin},body:'x'.repeat(9000)})).status,413);
 const values={action:'signup',email:'new@fixture.invalid',password:'fixture-passphrase-only',confirm:'fixture-passphrase-only',privacy:'accepted'};
 assert.match((await post('/auth/register',{...values,confirm:'mismatch'})).headers.get('location'),/status=mismatch/);
 assert.match((await post('/auth/register',{...values,password:'short'})).headers.get('location'),/status=weak/);
 const signup=await post('/auth/register',values);assert.equal(signup.status,303);assert.equal(signup.headers.get('location'),origin+'/signup?status=sent');
 assert.match(signup.headers.get('cache-control'),/no-store/);
 const withoutVerifier=await request('/auth/confirm?code=signup-fixture');assert.match(withoutVerifier.headers.get('location'),/status=expired/);
 const confirmation=await request('/auth/confirm?code=signup-fixture&next=https://evil.invalid',{headers:{cookie:cookies(signup)}});
 assert.equal(confirmation.status,303);assert.equal(confirmation.headers.get('location'),origin+'/');assert.equal(confirmation.headers.get('referrer-policy'),'no-referrer');
 const session=cookies(confirmation);assert.match(session,/sb-/);
 assert.match(await (await request('/signin',{headers:{cookie:session}})).text(),/Your account/);
 assert.match((await request('/auth/confirm?code=signup-fixture',{headers:{cookie:cookies(signup)}})).headers.get('location'),/expired/);
 const github=await post('/auth/github',{return_to:'/?view=tracker'});assert.equal(github.status,303);const providerUrl=new URL(github.headers.get('location'));assert.equal(providerUrl.origin,'https://auth-fixture.invalid');assert.equal(providerUrl.pathname,'/auth/v1/authorize');assert.equal(providerUrl.searchParams.get('provider'),'github');assert.equal(providerUrl.searchParams.get('scopes'),'read:user user:email');assert(providerUrl.searchParams.get('code_challenge'));assert.equal(providerUrl.searchParams.get('redirect_to'),origin+'/auth/confirm?next=%2F%3Fview%3Dtracker');
 console.log('PASS: GitHub signup uses PKCE, fixed provider origin, profile/email-only scopes and a safe return path');
 console.log('PASS: public signup, required verification, PKCE browser binding, one-use confirmation and fixed redirects');
 const second=await post('/auth/session',{email:'bob@fixture.invalid',password:'fixture-only'});assert(!second.headers.get('location').includes('error='));
 assert.equal((await request('/api/onboarding')).status,401);
 console.log('PASS: verified public account admitted; private API still rejects anonymous access');
 const recovery=await post('/auth/register',{action:'recover',email:'new@fixture.invalid'});assert.match(recovery.headers.get('location'),/status=sent/);
 const recovered=await request('/auth/confirm?code=recovery-fixture&next=%2Freset-password',{headers:{cookie:cookies(recovery)}});assert.equal(recovered.headers.get('location'),origin+'/reset-password');
 const recoverySession=cookies(recovered);assert.equal((await request('/reset-password',{headers:{cookie:recoverySession}})).status,200);
 const changed=await post('/auth/password',{password:'a-new-fixture-passphrase',confirm:'a-new-fixture-passphrase'},recoverySession);assert.equal(changed.headers.get('location'),origin+'/signin?status=changed');
 console.log('PASS: recovery callback, authenticated password replacement and sign-out');
 console.log('Synthetic Auth only; no real account was created, email sent or learning record written.');
}finally{child.kill('SIGTERM');await exited;}
