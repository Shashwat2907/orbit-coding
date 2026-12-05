import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
const port=process.env.ORBIT_AUTH_TEST_PORT||'5194';
const host=process.env.ORBIT_AUTH_TEST_HOST||'127.0.0.1';
assert.ok(['localhost','127.0.0.1'].includes(host));
const origin='http://'+host+':'+port;
const child=spawn(process.execPath,['--import',fileURLToPath(new URL('../tests/fixtures/independent-auth-provider.mjs',import.meta.url)),fileURLToPath(new URL('./run-standalone.mjs',import.meta.url)),'start','--hostname','127.0.0.1','--port',port],{
 env:{...process.env,ORBIT_AUTH_FIXTURE:'1',ORBIT_AUTH_PROVIDER:'supabase',ORBIT_PUBLIC_SIGNUP_ENABLED:'0',ORBIT_APP_ORIGIN:origin,ORBIT_ALLOWED_USER_IDS:'00000000-0000-4000-8000-000000000001',NEXT_PUBLIC_SUPABASE_URL:'https://auth-fixture.invalid',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'auth-fixture-publishable-not-a-real-key',
 // Override private settings too: a migrated checkout now has .env.local. An
 // accidental learning request in this fixture must never reach live storage.
 ORBIT_DATABASE_URL:'postgresql://orbit_app:fixture-only@database-fixture.invalid/postgres',ORBIT_DATABASE_CA:'',
 SUPABASE_STORAGE_SECRET_KEY:'fixture-storage-secret-not-a-real-key',ORBIT_PRIVATE_BUCKET:'fixture-private',
 CREDENTIAL_KEY:Buffer.alloc(32,1).toString('base64'),ORBIT_WORKER_ENABLED:'0',ORBIT_WORKER_USER_IDS:'',
 // run-standalone starts Next in a child, so preload the isolated transport there.
 NODE_OPTIONS:`--import ${JSON.stringify(fileURLToPath(new URL('../tests/fixtures/independent-auth-provider.mjs',import.meta.url)))}`},stdio:['ignore','pipe','pipe'],
});
let output='';child.stdout.on('data',chunk=>{output+=chunk;});child.stderr.on('data',chunk=>{output+=chunk;});
const exit=once(child,'exit');
const request=(path,init={})=>fetch(origin+path,{redirect:'manual',...init});
const cookies=response=>response.headers.getSetCookie().map(value=>value.split(';')[0]).join('; ');
const post=(values,cookie='')=>request('/auth/session',{method:'POST',headers:{origin,'content-type':'application/x-www-form-urlencoded',cookie},body:new URLSearchParams(values)});
try{
 await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{clearInterval(poll);reject(new Error('Test server did not start: '+output));},20000);
  const poll=setInterval(()=>{if(output.includes('Ready in')){clearInterval(poll);clearTimeout(timer);resolve();}else if(child.exitCode!==null){clearInterval(poll);clearTimeout(timer);reject(new Error(output));}},50);
 });
 for(const path of ['/api/workspace','/api/jobs']){
  const r=await request(path,{headers:{'oai-authenticated-user-id':'forged','oai-authenticated-user-email':'forged@fixture.invalid','x-orbit-service':'1','x-forwarded-host':'shashwat-coding-workspace.vastbud.chatgpt.site'}});
  assert.equal(r.status,401,path);
 }
 console.log('PASS: forged Sites identity and service headers denied');
 for(const headers of [{},{origin:'https://evil.invalid'},{origin,'sec-fetch-site':'cross-site'}]){
  assert.equal((await request('/auth/session',{method:'POST',headers,body:'email=alice&password=fixture'})).status,403);
 }
 assert.equal((await request('/auth/session',{method:'POST',headers:{origin},body:'x'.repeat(9000)})).status,413);
 console.log('PASS: origin and size guards');
 const root=await request('/');assert.equal(root.status,200);assert.match(await root.text(),/id="landing-title"/);
 const deep=await request('/?view=tracker');assert.equal(deep.status,307);assert.match(deep.headers.get('location'),/^\/signin/);
 const login=await post({email:'alice@fixture.invalid',password:'fixture-only',return_to:'/?view=tracker'});
 assert.equal(login.status,303);assert.equal(login.headers.get('location'),origin+'/auth/complete?return_to=%2F%3Fview%3Dtracker');assert.match(login.headers.get('cache-control'),/no-store/);
 const session=cookies(login);assert.match(session,/sb-/);
 const complete=await request('/auth/complete?return_to=%2F%3Fview%3Dtracker',{headers:{cookie:session}});
 assert.equal(complete.status,303);assert.equal(complete.headers.get('location'),origin+'/?view=tracker');
 const missing=await request('/auth/complete?return_to=%2F%3Fview%3Dtracker');
 assert.match(missing.headers.get('location'),/error=browser-session/);assert.match(missing.headers.get('cache-control'),/no-store/);
 const account=await request('/signin',{headers:{cookie:session}});assert.equal(account.status,200);assert.match(await account.text(),/Your account/);
 console.log('PASS: allowlisted account signs in; server verifies session; redirect and cookies preserved');
 const badPassword=await post({email:'alice@fixture.invalid',password:'wrong-fixture-password'});
 assert.match(badPassword.headers.get('location'),/error=invalid/);
 const failurePage=await request('/signin?error=invalid');
 assert.match(await failurePage.text(),/Email or password was not accepted/);
 const denied=await post({email:'bob@fixture.invalid',password:'fixture-only'});
 assert.match(denied.headers.get('location'),/error=invalid/);
 const deniedPage=await request('/signin',{headers:{cookie:cookies(denied)}});assert.match(await deniedPage.text(),/Welcome back/);
 console.log('PASS: second account denied despite editable owner metadata');
 const expired=JSON.parse(Buffer.from(decodeURIComponent(session.split('=')[1]).replace(/^base64-/,''),'base64url').toString());
 expired.expires_at=1;
 const expiredCookie=session.split('=')[0]+'=base64-'+Buffer.from(JSON.stringify(expired)).toString('base64url');
 const refresh=await request('/signin',{headers:{cookie:expiredCookie}});
 assert.equal(refresh.status,200);assert.match(await refresh.text(),/Your account/);assert.ok(refresh.headers.getSetCookie().length>0);assert.match(refresh.headers.get('cache-control'),/no-store/);
 console.log('PASS: expired session refresh reaches browser cookies and server rendering');
 const logout=await post({action:'signout'},cookies(refresh));assert.match(logout.headers.get('location'),/error=signed-out/);
 const signedOut=await request('/signin',{headers:{cookie:cookies(logout)}});assert.match(await signedOut.text(),/Welcome back/);
 console.log('PASS: sign-out clears session');
 const redirectAttack=await post({email:'alice@fixture.invalid',password:'fixture-only',return_to:'//evil.invalid'});assert.equal(redirectAttack.headers.get('location'),origin+'/auth/complete?return_to=%2F');
 console.log('PASS: external return URL rejected');
 console.log('Provider was a local fixture. No real account or learning data was used.');
}finally{child.kill('SIGTERM');await exit;}
