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
 assert.equal(code,name==='interrupted'?42:extra.ORBIT_WORKER_FIXTURE_FAIL_TICK||extra.ORBIT_WORKER_FIXTURE_WAIT?1:0,output);
 return {result:JSON.parse(readFileSync(file,'utf8')),output};
}
const interrupted=await run('interrupted',{ORBIT_WORKER_FIXTURE_CRASH:'1'});
assert.equal(interrupted.result.status,'running');assert.equal(interrupted.result.analysisUses,1);assert.equal(interrupted.result.claimed,true);
console.log('PASS: a terminated Node worker leaves its claim and allowance committed');
// Advance the synthetic lease/claim expiry, not the actual application clock.
const resumed=await run('resumed',{ORBIT_WORKER_FIXTURE_RECOVER:'1'});
assert.equal(resumed.result.status,'done');assert.equal(resumed.result.analysisUses,2);assert.equal(resumed.result.attempts,2);assert.equal(resumed.result.claimed,false);
assert.equal(resumed.result.editorialParts,3);assert.equal(resumed.result.sourcePreserved,true);assert.equal(resumed.result.edition,'My edition');assert.equal(resumed.result.note,'My note');
console.log('PASS: a new Node process resumes and saves the full editorial, source and user edition');
const idle=await run('idle');assert.equal(idle.result.calls,0);assert.equal(idle.result.analysisUses,2);
console.log('PASS: another restart respects durable scheduling and does not repeat inference');
const stopped=await run('shutdown',{},true);assert.equal(stopped.result.calls,0);
console.log('PASS: SIGTERM stops the idle worker and closes its database cleanly');
const failed=await run('failed-tick',{ORBIT_WORKER_FIXTURE_FAIL_TICK:'1'});
assert.equal(failed.result.calls,0);assert.match(failed.output,/"failed":1/);
console.log('PASS: a failed scheduled tick exits unsuccessfully instead of reporting a green run');
const deadline=await run('deadline',{ORBIT_WORKER_ONCE_TIMEOUT_SECONDS:'1',ORBIT_WORKER_FIXTURE_WAIT:'1',ORBIT_WORKER_FIXTURE_DB:path.join(root,'deadline-database')});
assert.equal(deadline.result.claimed,true);assert.equal(deadline.result.analysisUses,1);assert.equal(deadline.result.edition,'My edition');assert.equal(deadline.result.note,'My note');assert.match(deadline.output,/execution limit/);
console.log('PASS: execution deadline interrupts inference, retains the claim/allowance and preserves user edits');
assert(!resumed.output.includes('test-provider-key'));
console.log('All provider/storage transports were local fixtures; no browser, live account or external requests were used.');
