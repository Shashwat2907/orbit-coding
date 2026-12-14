import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=mkdtempSync(path.join(tmpdir(),'orbit-worker-acceptance-')),owner='00000000-0000-4000-8000-000000000001';
async function run(name,extra={},idleLoop=false) {
 const file=path.join(root,name+'.json');
 const env={PATH:process.env.PATH,HOME:process.env.HOME,ORBIT_WORKER_FIXTURE:'1',ORBIT_WORKER_FIXTURE_DB:path.join(root,'database'),ORBIT_WORKER_FIXTURE_RESULT:file,
  ORBIT_WORKER_ENABLED:'1',ORBIT_WORKER_USER_IDS:owner,ORBIT_ALLOWED_USER_IDS:owner,ORBIT_APP_ORIGIN:'http://127.0.0.1:5174',CREDENTIAL_KEY:Buffer.alloc(32,1).toString('base64'),
  ORBIT_DATABASE_URL:'postgresql://orbit_app:fixture-only@database.invalid/orbit',NEXT_PUBLIC_SUPABASE_URL:'https://storage-fixture.invalid',SUPABASE_STORAGE_SECRET_KEY:'fixture-secret-not-a-real-key',ORBIT_PRIVATE_BUCKET:'orbit-private',GEMINI_MODEL:'fixture-model',...extra};
 const child=spawn(process.execPath,['--experimental-strip-types','--import',fileURLToPath(new URL('../tests/fixtures/worker-process-preload.mjs',import.meta.url)),'.worker/main.mjs',...(idleLoop?[]:['--once'])],{env,stdio:['ignore','pipe','pipe']});
 let output='';child.stdout.on('data',chunk=>{output+=chunk;if(idleLoop&&output.includes('worker.tick'))child.kill('SIGTERM');});child.stderr.on('data',chunk=>{output+=chunk;});
 const watchdog=setTimeout(()=>child.kill('SIGKILL'),20000);
 const code=await new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',resolve);}).finally(()=>clearTimeout(watchdog));
 assert.equal(code,extra.ORBIT_WORKER_FIXTURE_FAIL_TICK||extra.ORBIT_WORKER_FIXTURE_WAIT?1:0,output);
 return {result:JSON.parse(readFileSync(file,'utf8')),output};
}
const untouched={calls:0,status:'pending',attempts:0,analysisUses:0,claimed:false,editorialParts:0,edition:'My edition',note:'My note'};
const first=await run('first');
assert.deepEqual(first.result,untouched);
assert.match(first.output,/"completed":1/);
console.log('PASS: a scheduled worker keeps old AI jobs dormant and preserves user edits');
const restarted=await run('restart');assert.deepEqual(restarted.result,untouched);
console.log('PASS: restarting the worker does not resume or charge for old inference');
const stopped=await run('shutdown',{},true);assert.deepEqual(stopped.result,untouched);
console.log('PASS: SIGTERM stops the idle worker and closes its database cleanly');
const failed=await run('failed-tick',{ORBIT_WORKER_FIXTURE_FAIL_TICK:'1'});
assert.deepEqual(failed.result,untouched);assert.match(failed.output,/"failed":1/);
console.log('PASS: a failed scheduled tick exits unsuccessfully');
const deadline=await run('deadline',{ORBIT_WORKER_ONCE_TIMEOUT_SECONDS:'1',ORBIT_WORKER_FIXTURE_WAIT:'1',ORBIT_WORKER_FIXTURE_DB:path.join(root,'deadline-database')});
assert.deepEqual(deadline.result,untouched);assert.match(deadline.output,/execution limit/);
console.log('PASS: the execution deadline retains queued records and user edits');
assert(!first.output.includes('retired-fixture-key-must-not-be-read'));
console.log('All provider and storage transports used local fixtures.');
