import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync, symlinkSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mirrorDevelopmentBuild, validateDevelopmentTarget, configuredDevelopmentTarget, developmentConfig} from '../scripts/extension-development.mjs';
import {startDevelopmentUpdates} from '../extension/development-updates.js';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'orbit-development-test-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  const source = join(root, 'source'), target = join(root, 'loaded');
  for (const path of [source,target]) mkdirSync(path);
  const manifest = {manifest_version:3, name:'Orbit companion', version:'0.8.17', background:{service_worker:'background.js', type:'module'}, permissions:['storage','alarms','tabs']};
  for (const path of [source,target]) writeFileSync(join(path,'manifest.json'), JSON.stringify(manifest));
  writeFileSync(join(source,'background.js'), 'export function developmentIdle(){return true;}');
  writeFileSync(join(source,'development-updates.js'), 'export function startDevelopmentUpdates(){}');
  return {root,source,target,manifest};
}

test('development copy preserves the loaded path and unrelated files; publishes a deterministic completed revision', t => {
  const {source,target,manifest} = fixture(t);
  writeFileSync(join(target,'my-installation-note.txt'), 'keep');
  const result = mirrorDevelopmentBuild(source,target);
  assert.match(result.revision, /^[a-f0-9]{64}$/);
  assert.equal(result.directory, target);
  const installed = JSON.parse(readFileSync(join(target,'manifest.json'),'utf8'));
  assert.deepEqual(installed.permissions, manifest.permissions);
  assert.equal(installed.background.service_worker, 'development-background.js');
  assert.match(readFileSync(join(target,'development-background.js'),'utf8'), new RegExp(result.revision));
  assert.equal(JSON.parse(readFileSync(join(target,'development-build.json'),'utf8')).revision,result.revision);
  assert.equal(readFileSync(join(target,'my-installation-note.txt'),'utf8'),'keep');
  assert.equal(mirrorDevelopmentBuild(source,target).revision,result.revision);
  assert.equal(JSON.parse(readFileSync(join(source,'manifest.json'),'utf8')).background.service_worker,'background.js');
  writeFileSync(join(source,'background.js'), 'export function developmentIdle(){return false;}');
  assert.notEqual(mirrorDevelopmentBuild(source,target).revision,result.revision);
});

test('development configuration refuses other extensions, symbolic links and overlapping source folders', t => {
  const {root,source,target,manifest} = fixture(t);
  assert.equal(configuredDevelopmentTarget(root,source),null);
  writeFileSync(join(root,developmentConfig),JSON.stringify({schema:1,directory:target}));
  assert.equal(configuredDevelopmentTarget(root,source),target);
  assert.throws(() => validateDevelopmentTarget('relative',source), /absolute/);
  assert.throws(() => validateDevelopmentTarget(source,source), /separate/);
  assert.throws(() => validateDevelopmentTarget(root,source), /separate/);
  writeFileSync(join(target,'manifest.json'),JSON.stringify({...manifest,name:'Another extension'}));
  assert.throws(() => mirrorDevelopmentBuild(source,target), /not an existing Orbit/);
  writeFileSync(join(target,'manifest.json'),JSON.stringify(manifest));
  symlinkSync(join(source,'background.js'),join(target,'linked-file'));
  assert.throws(() => mirrorDevelopmentBuild(source,target), /symbolic links/);
});

test('hosted packages cannot overwrite local installations; incomplete copies have no ready marker', t => {
  const {source,target,manifest} = fixture(t);
  const first = mirrorDevelopmentBuild(source,target);
  writeFileSync(join(source,'manifest.json'),JSON.stringify({...manifest,homepage_url:'https://orbit.example/'}));
  assert.throws(() => mirrorDevelopmentBuild(source,target), /Hosted packages/);
  assert.equal(JSON.parse(readFileSync(join(target,'development-build.json'),'utf8')).revision,first.revision);
  writeFileSync(join(source,'manifest.json'),JSON.stringify(manifest));
  writeFileSync(join(source,'cannot-copy.js'),'');
  mkdirSync(join(target,'cannot-copy.js'));
  assert.throws(() => mirrorDevelopmentBuild(source,target));
  assert.equal(existsSync(join(target,'development-build.json')),false);
});

async function updater(options = {}) {
  const state = {revision:'a'.repeat(64), idle:true, contexts:[], tabs:[], reloads:0, requests:[], alarms:[], ...options};
  let onAlarm;
  const api = {runtime:{getURL:path=>'chrome-extension://fixture/'+path, getContexts:async()=>state.contexts, reload(){state.reloads++;}}, tabs:{query:async()=>state.tabs}, alarms:{create(name,settings){state.alarms.push({name,settings});},onAlarm:{addListener(listener){onAlarm=listener;}}}};
  const check = startDevelopmentUpdates({revision:'a'.repeat(64), idle:()=>state.idle, api, request:async(url,init)=>{state.requests.push({url,init});if(state.offline)throw new Error('not ready');return {ok:state.ok!==false,json:async()=>({schema:state.schema??1,revision:state.revision})};}});
  await new Promise(resolve=>setImmediate(resolve));
  return {state,check,onAlarm};
}

test('local updates reload only a changed complete build; checks fetch JSON from the installed folder',async()=>{
  const {state,check,onAlarm} = await updater();
  assert.equal(state.reloads,0);
  assert.equal(state.requests[0].url,'chrome-extension://fixture/development-build.json');
  assert.equal(state.requests[0].init.cache,'no-store');
  assert.equal(state.alarms[0].settings.periodInMinutes,1);
  state.revision='b'.repeat(64);onAlarm({name:'relay'});
  assert.equal(state.reloads,0);
  await check();assert.equal(state.reloads,1);
});

test('updates wait for coding tabs, popup UI and background work; malformed/unavailable markers never reload',async()=>{
  const {state,check} = await updater();state.revision='b'.repeat(64);
  for (const changes of [{tabs:[{id:1,url:'https://leetcode.com/problems/two-sum/'}]},{contexts:[{contextType:'POPUP'}]},{idle:false},{revision:'remote-script-url'},{schema:2},{ok:false},{offline:true}]) {
    Object.assign(state,{idle:true,tabs:[],contexts:[],revision:'b'.repeat(64),schema:1,ok:true,offline:false},changes);
    await check();assert.equal(state.reloads,0);
  }
  Object.assign(state,{idle:true,tabs:[],contexts:[],revision:'b'.repeat(64),schema:1,ok:true,offline:false});
  await check();assert.equal(state.reloads,1);
});
