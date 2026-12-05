import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {personalConfiguration,supervisePersonalProcesses} from '../scripts/personal-runtime.mjs';

function environment(){return {
 ORBIT_AUTH_PROVIDER:'self-hosted',ORBIT_OBJECT_STORAGE:'filesystem',ORBIT_APP_ORIGIN:'http://localhost:5173',
 ORBIT_DATABASE_URL:'postgresql://orbit_app:fixture@localhost/orbit',ORBIT_AUTH_DATABASE_URL:'postgresql://orbit_auth_app:fixture@localhost/orbit',
 ORBIT_OBJECT_DIRECTORY:'/private/orbit-fixture',CREDENTIAL_KEY:Buffer.alloc(32,1).toString('base64'),ORBIT_AUTH_SECRET:'separate fixture authentication secret only',
 ORBIT_ALLOWED_USER_IDS:'00000000-0000-4000-8000-000000000001',ORBIT_WORKER_USER_IDS:'00000000-0000-4000-8000-000000000001',ORBIT_WORKER_ENABLED:'1',
};}
const execute=promisify(execFile),launcher=fileURLToPath(new URL('../scripts/personal-runtime.mjs',import.meta.url));
test('personal startup preserves identity and secrets, bounds resources and closes public flows without mutating input',()=>{
 const input=environment(),result=personalConfiguration(input);
 assert.equal(input.ORBIT_DATABASE_POOL_SIZE,undefined);assert.equal(result.CREDENTIAL_KEY,input.CREDENTIAL_KEY);
 assert.equal(result.ORBIT_ALLOWED_USER_IDS,input.ORBIT_ALLOWED_USER_IDS);assert.equal(result.ORBIT_AUTH_PROVIDER,'self-hosted');
 assert.equal(result.ORBIT_DATABASE_POOL_SIZE,'2');assert.equal(result.ORBIT_WORKER_INTERVAL_SECONDS,'60');
 for(const key of ['ORBIT_PUBLIC_SIGNUP_ENABLED','ORBIT_GITHUB_LOGIN_ENABLED','ORBIT_EMAIL_SIGNUP_ENABLED','ORBIT_AUTH_MAIL_WORKER_ENABLED'])assert.equal(result[key],'0');
});
test('retired managed-backend startup cannot be selected or inherited into the independent runtime',()=>{
 const env={...environment(),ORBIT_AUTH_PROVIDER:'supabase',ORBIT_OBJECT_STORAGE:'postgres',NEXT_PUBLIC_SUPABASE_URL:'https://example.supabase.co',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'fixture-public-key-with-no-account',ORBIT_AUTH_DATABASE_URL:undefined,ORBIT_AUTH_SECRET:undefined,ORBIT_DATABASE_URL:'postgresql://orbit_app.fixture:fixture@localhost/orbit'};
 assert.throws(()=>personalConfiguration(env,{currentAuth:true}),/retired/);
 assert.throws(()=>personalConfiguration(env));
 const owned=personalConfiguration({...environment(),NEXT_PUBLIC_SUPABASE_URL:env.NEXT_PUBLIC_SUPABASE_URL,SUPABASE_STORAGE_SECRET_KEY:'unused-fixture'});
 assert.equal(owned.NEXT_PUBLIC_SUPABASE_URL,undefined);assert.equal(owned.SUPABASE_STORAGE_SECRET_KEY,undefined);
 for(const host of ['db.example.supabase.co','aws-1-ap-south-1.pooler.supabase.com','db.example.neon.tech'])assert.throws(()=>personalConfiguration({...environment(),ORBIT_DATABASE_URL:`postgresql://orbit_app:fixture@${host}/orbit`,ORBIT_AUTH_DATABASE_URL:`postgresql://orbit_auth_app:fixture@${host}/orbit`}),/retired/);
 assert.equal(personalConfiguration({...environment(),ORBIT_OBJECT_STORAGE:'postgres',ORBIT_OBJECT_DIRECTORY:''}).ORBIT_OBJECT_STORAGE,'postgres');
});
test('an explicitly selected managed database keeps own auth and an idle-safe worker interval',()=>{
 const host='ep-personal-example.ap-southeast-1.aws.neon.tech';
 const env={...environment(),ORBIT_DATABASE_URL:`postgresql://orbit_app:fixture@${host}/orbit`,ORBIT_AUTH_DATABASE_URL:`postgresql://orbit_auth_app:fixture@${host}/orbit`,ORBIT_MANAGED_DATABASE_HOST:host};
 assert.throws(()=>personalConfiguration(env),/1200 seconds/);
 const configured=personalConfiguration({...env,ORBIT_WORKER_INTERVAL_SECONDS:'1200'});
 assert.equal(configured.ORBIT_AUTH_PROVIDER,'self-hosted');assert.equal(configured.ORBIT_WORKER_INTERVAL_SECONDS,'1200');
 assert.throws(()=>personalConfiguration({...env,ORBIT_WORKER_INTERVAL_SECONDS:'1200',ORBIT_MANAGED_DATABASE_HOST:'different.neon.tech'}),/approved/);
});

test('personal startup rejects multiple owners, public flows, mismatched databases and weakened storage',()=>{
 for(const change of [
  {ORBIT_ALLOWED_USER_IDS:environment().ORBIT_ALLOWED_USER_IDS+',00000000-0000-4000-8000-000000000002'},
  {ORBIT_WORKER_USER_IDS:'00000000-0000-4000-8000-000000000002'},
  {ORBIT_AUTH_PROVIDER:'supabase'},{ORBIT_OBJECT_STORAGE:'supabase'},{ORBIT_WORKER_ENABLED:'0'},
  {ORBIT_PUBLIC_SIGNUP_ENABLED:'1'},{ORBIT_EMAIL_SIGNUP_ENABLED:'1'},{ORBIT_GITHUB_LOGIN_ENABLED:'1'},{ORBIT_AUTH_MAIL_WORKER_ENABLED:'1'},
  {ORBIT_AUTH_DATABASE_URL:'postgresql://orbit_auth_app:fixture@elsewhere.invalid/orbit'},
  {ORBIT_AUTH_DATABASE_URL:'postgresql://orbit_auth_app:fixture@localhost/other'},
  {ORBIT_DATABASE_URL:'postgresql://postgres:fixture@localhost/orbit'},
  {ORBIT_DATABASE_URL:'postgresql://orbit_app:fixture@localhost/orbit?sslmode=disable'},
  {ORBIT_OBJECT_DIRECTORY:'public/objects'},{ORBIT_OBJECT_DIRECTORY:join(process.cwd(),'public','objects')},
  {ORBIT_DATABASE_POOL_SIZE:'5'},{ORBIT_WORKER_INTERVAL_SECONDS:'15'},
  {CREDENTIAL_KEY:'wrong'},{ORBIT_AUTH_SECRET:environment().CREDENTIAL_KEY},
  {ORBIT_APP_ORIGIN:'http://untrusted.invalid:5173'},{ORBIT_APP_ORIGIN:'http://localhost:5174'},
 ])assert.throws(()=>personalConfiguration({...environment(),...change}));
});
test('personal process supervisor terminates the peer and reports failure when a child exits',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'orbit-personal-process-'));
 try{
  const marker=join(directory,'stopped');
  const peer=`import {writeFileSync} from 'node:fs';process.on('SIGTERM',()=>{writeFileSync(process.env.FIXTURE_STOP,'stopped');process.exit(0)});setInterval(()=>{},1000);`;
  const result=await supervisePersonalProcesses([
   [process.execPath,'--input-type=module','-e',peer],
   [process.execPath,'-e','setTimeout(()=>process.exit(0),500)'],
  ],{env:{...process.env,FIXTURE_STOP:marker},stdio:'ignore',shutdownMs:2000});
  assert.equal(result,1);assert.equal(await readFile(marker,'utf8'),'stopped');
 }finally{await rm(directory,{recursive:true,force:true});}
});
test('personal process supervisor handles requested shutdown, missing executables and stubborn peers',async()=>{
 const stop=new AbortController();
 const result=supervisePersonalProcesses([[process.execPath,'-e',"process.on('SIGTERM',()=>{});setInterval(()=>{},1000)"]],{signal:stop.signal,stdio:'ignore',shutdownMs:100});
 setTimeout(()=>stop.abort(),300);assert.equal(await result,0);
 assert.equal(await supervisePersonalProcesses([['/nonexistent/orbit-fixture'],[process.execPath,'-e','setInterval(()=>{},1000)']],{stdio:'ignore',shutdownMs:100}),1);
});
test('personal CLI checks without a database and does not start web after failed storage preflight',async()=>{
 const env={...process.env,...environment()};
 const checked=await execute(process.execPath,[launcher,'--check'],{env,timeout:5000});
 assert.match(checked.stdout,/No connections or data changes/);
 assert(!checked.stdout.includes(env.CREDENTIAL_KEY));assert(!checked.stdout.includes(env.ORBIT_DATABASE_URL));
 const directory=await mkdtemp(join(tmpdir(),'orbit-personal-preflight-'));
 try{
  await mkdir(join(directory,'.worker'));
  await writeFile(join(directory,'.worker','main.mjs'),'process.exit(1);');
  await assert.rejects(execute(process.execPath,[launcher],{env,cwd:directory,timeout:5000}),error=>{
   assert.equal(error.code,1);assert.match(error.stderr,/Web and background processing were not started/);
   assert(!error.stderr.includes(env.CREDENTIAL_KEY));assert(!error.stderr.includes(env.ORBIT_DATABASE_URL));return true;
  });
 }finally{await rm(directory,{recursive:true,force:true});}
});
