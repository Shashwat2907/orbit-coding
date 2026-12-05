import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {load} from 'js-yaml';

test('hosting definition cannot silently provision a paid worker, disk or database',async()=>{
 const config=load(await readFile(new URL('../render.yaml',import.meta.url),'utf8'));
 assert.deepEqual(Object.keys(config),['services']);assert.equal(config.services.length,1);
 const web=config.services[0];assert.equal(web.type,'web');assert.equal(web.runtime,'node');assert.equal(web.plan,'free');
 assert.equal(web.autoDeployTrigger,'off');assert.equal(web.disk,undefined);assert.equal(web.numInstances,undefined);
 assert.match(web.startCommand,/0\.0\.0\.0.*\$PORT/);
 assert.match(web.buildCommand,/npm run package:extension && npm run build/);
 const env=Object.fromEntries(web.envVars.map(item=>[item.key,item]));
 assert.equal(env.ORBIT_AUTH_PROVIDER.value,'self-hosted');assert.equal(env.ORBIT_OBJECT_STORAGE.value,'postgres');assert.equal(env.ORBIT_TRANSFER_METER_ENABLED.value,'1');assert.equal(env.ORBIT_PUBLIC_SIGNUP_ENABLED.value,'0');assert(!Object.keys(env).some(name=>name.includes('SUPABASE')));
 assert.equal(env.ORBIT_WORKER_ENABLED.value,'0');assert.equal(env.CREDENTIAL_KEY.sync,false);assert.equal(env.CREDENTIAL_KEY.generateValue,undefined);
 for(const name of ['ORBIT_DATABASE_URL','ORBIT_DATABASE_CA','ORBIT_AUTH_DATABASE_URL','ORBIT_AUTH_SECRET','CREDENTIAL_KEY'])assert.equal(env[name].value,undefined);
});

test('scheduled runner is gated, bounded and gives secrets only to its processing step',async()=>{
 const config=load(await readFile(new URL('../.github/workflows/orbit-background.yml',import.meta.url),'utf8'));
 assert.deepEqual(Object.keys(config.on).sort(),['schedule','workflow_dispatch']);
 assert.deepEqual(config.permissions,{contents:'read'});assert.equal(config.concurrency['cancel-in-progress'],false);
 const job=config.jobs.process;assert.equal(job['runs-on'],'ubuntu-latest');assert.equal(job['timeout-minutes'],4);
 assert.match(job.if,/vars\.ORBIT_BACKGROUND_ENABLED == 'true'/);assert.match(job.if,/vars\.ORBIT_FREE_ACTIONS_BUDGET_CONFIRMED == 'true'/);
 assert.equal(config.on.schedule.length,1);assert.equal(config.on.schedule[0].cron,'17 */2 * * *');
 const steps=job.steps,process=steps.at(-1);assert.equal(process.run,'node .worker/main.mjs --once');assert.equal(process.env.ORBIT_WORKER_ONCE_TIMEOUT_SECONDS,'120');
 assert.equal(steps[0].with['persist-credentials'],false);assert.equal(steps[1].with['package-manager-cache'],false);
 for(const step of steps.slice(0,-1)){assert.equal(step.env,undefined);assert(!JSON.stringify(step).includes('secrets.'));if(step.uses)assert.match(step.uses,/@[0-9a-f]{40}$/);}
 for(const name of ['ORBIT_ALLOWED_USER_IDS','ORBIT_WORKER_USER_IDS','ORBIT_DATABASE_URL','ORBIT_MANAGED_DATABASE_HOST','CREDENTIAL_KEY'])assert.match(process.env[name],/^\$\{\{ secrets\.[A-Z_]+ \}\}$/);
 assert.equal(process.env.ORBIT_AUTH_PROVIDER,'self-hosted');assert.equal(process.env.ORBIT_OBJECT_STORAGE,'postgres');assert.equal(process.env.ORBIT_TRANSFER_METER_ENABLED,'1');assert.equal(process.env.ORBIT_PUBLIC_SIGNUP_ENABLED,'0');assert(!Object.keys(process.env).some(name=>name.includes('SUPABASE')||name.startsWith('GOOGLE_')));
 assert.equal(process.env.GEMINI_API_KEY,undefined);assert.equal(config.env,undefined);assert.equal(job.env,undefined);
});


test('Vercel keeps one region, bounded requests, a daily free fallback and no source secrets',async()=>{
 const config=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url),'utf8'));
 assert.equal(config.framework,'nextjs');assert.equal(config.buildCommand,'npm run build:hosted');assert.deepEqual(config.regions,['bom1']);
 assert.equal(config.outputDirectory,'.next-standalone');
 assert.equal(config.functions['app/api/**/*.ts'].maxDuration,240);assert.equal(config.env.ORBIT_WORKER_ENABLED,'0');assert.equal(config.env.ORBIT_AUTH_PROVIDER,'self-hosted');assert.equal(config.env.ORBIT_OBJECT_STORAGE,'postgres');assert.equal(config.env.ORBIT_TRANSFER_METER_ENABLED,'1');assert.equal(config.env.ORBIT_PUBLIC_SIGNUP_ENABLED,'0');
 assert.deepEqual(config.crons,[{path:'/api/internal/process',schedule:'0 2 * * *'}]);assert.equal(config.env.ORBIT_SCHEDULED_PROCESSING_ENABLED,'1');assert.equal(config.env.CRON_SECRET,undefined);
 for(const name of ['CREDENTIAL_KEY','ORBIT_DATABASE_URL','SUPABASE_STORAGE_SECRET_KEY'])assert.equal(config.env[name],undefined);
 const scripts=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8')).scripts;
 assert.match(scripts['build:hosted'],/package:extension && npm run package:extension:firefox && npm run build/);
 const engines=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8')).engines;
 assert.equal(engines.node,'>=22.13.0 <23');
});
