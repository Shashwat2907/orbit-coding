import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,cpSync,readFileSync,writeFileSync,rmSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import vm from 'node:vm';
import {firefoxManifest,prepareFirefoxExtension} from '../scripts/extension-firefox.mjs';
import {validateExtensionScripts} from '../scripts/extension-validation.mjs';
import {FIREFOX_EXTENSION_ID} from '../shared/extension-identity.mjs';
const source=JSON.parse(readFileSync(new URL('../extension/manifest.json',import.meta.url),'utf8'));

test('Firefox packaging adapts loopback patterns while preserving exact relay ports, editor bridges and Chromium source',()=>{
 const before=structuredClone(source),manifest=firefoxManifest(source);
 assert.deepEqual(manifest.permissions,source.permissions);assert.deepEqual(manifest.host_permissions,['https://leetcode.com/*','https://codeforces.com/*','http://localhost/*','http://127.0.0.1/*']);assert.deepEqual(manifest.content_scripts.slice(0,3),source.content_scripts.slice(0,3));const relay=manifest.content_scripts.find(s=>s.js.includes('relay.js'));assert.deepEqual(relay.matches,['http://localhost/*','http://127.0.0.1/*']);assert.deepEqual(relay.include_globs,['http://localhost:5173/*','http://127.0.0.1:5173/*']);
 assert.equal(manifest.background.service_worker,undefined);assert.deepEqual(manifest.background.scripts,['background-firefox.js']);assert.equal(manifest.browser_specific_settings.gecko.id,FIREFOX_EXTENSION_ID);assert.deepEqual(source,before);
});
test('hosted Firefox builds pin a permanent HTTPS update feed without changing the local package',()=>{
 assert.equal(firefoxManifest(source).browser_specific_settings.gecko.update_url,undefined);
 const hosted=structuredClone(source);hosted.homepage_url='https://orbit-coding.vercel.app/';
 assert.equal(firefoxManifest(hosted).browser_specific_settings.gecko.update_url,'https://orbit-coding.vercel.app/extension-updates/firefox.json');
 for(const origin of ['http://orbit.example/','https://orbit.example/wrong','https://user:password@orbit.example/'])assert.throws(()=>firefoxManifest({...source,homepage_url:origin}),/exact HTTPS/);
});
test('the relay refuses other localhost ports even with Gecko host-level permissions',()=>{
 const code=readFileSync(new URL('../extension/relay.js',import.meta.url),'utf8');
 const gecko=firefoxManifest(source),normalized=structuredClone(gecko);for(const script of normalized.content_scripts)script.js=script.js.map(file=>'moz-extension://fixture/'+file);
 for(const manifest of [source,gecko,normalized]){
  for(const origin of ['http://localhost:5173','http://127.0.0.1:5173','http://localhost:5198','http://localhost.evil.example:5173','https://localhost:5173']){
   let connected=false;
   vm.runInNewContext(code,{chrome:{runtime:{getManifest:()=>manifest,getURL:file=>'moz-extension://fixture/'+file,onMessage:{addListener(){connected=true;}}}},location:{origin}});
   assert.equal(connected,['http://localhost:5173','http://127.0.0.1:5173'].includes(origin),origin);
  }
 }
 const hosted=structuredClone(source);hosted.host_permissions.push('https://orbit.example/*');hosted.content_scripts.at(-1).matches.push('https://orbit.example/*');
 const converted=firefoxManifest(hosted);assert(converted.content_scripts.at(-1).include_globs.includes('https://orbit.example/*'));assert(converted.host_permissions.includes('https://orbit.example/*'));
});
test('the generated Firefox event page runs on browser-only APIs and returns actual capture settings',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'orbit-firefox-'));
 try{
  // Test source conversion independently of mutable Vite output. Package builds
  // validate the bundled popup/guide separately; they may run concurrently.
  cpSync(new URL('../extension',import.meta.url),directory,{recursive:true,filter:path=>!path.endsWith('/assets')&&!path.endsWith('/guide-assets')});
  const testManifest=structuredClone(source);for(const script of testManifest.content_scripts)script.js=script.js.map(file=>file==='guide-assets/guide.js'?'guide.js':file);
  writeFileSync(join(directory,'manifest.json'),JSON.stringify(testManifest));
  await prepareFirefoxExtension(directory);assert(validateExtensionScripts(directory).includes(join(directory,'background-firefox.js')));assert(existsSync(join(directory,'background-firefox.js')));
  let listener;const storage={ownerId:'owner',pairedOrigin:'http://localhost:5173',replayEnabled:true,directToken:'fixture',directExpiresAt:Date.now()+60000};
  const browser={runtime:{id:FIREFOX_EXTENSION_ID,getManifest:()=>({version:source.version}),getURL:path=>'moz-extension://00000000-0000-4000-8000-000000000001/'+path,onMessage:{addListener:fn=>{listener=fn;}}},storage:{local:{get:async keys=>Object.fromEntries(keys.map(key=>[key,storage[key]])),set:async row=>Object.assign(storage,row)}},tabs:{onUpdated:{addListener(){}}},alarms:{create(){},onAlarm:{addListener(){}}}};
  const background=readFileSync(join(directory,'background-firefox.js'),'utf8');
  assert(background.includes('// background.js'));assert(background.includes('// workspace-origin.js'));
  vm.runInNewContext(background,{browser,crypto,URL,TextEncoder,AbortSignal,setTimeout,clearTimeout});
  const reply=await new Promise(resolve=>listener({type:'capture-settings'},{tab:{url:'https://leetcode.com/problems/two-sum/'}},resolve));assert.equal(reply.ownerId,'owner');assert.equal(reply.replayEnabled,true);assert.equal(reply.version,source.version);assert.equal(reply.directReady,true);
  for(const file of ['popup.js','guide.js','capture.js','telemetry.js','relay.js']){const code=readFileSync(join(directory,file),'utf8');assert(!/\bchrome\.(?:runtime|storage|tabs)/.test(code),file+' still uses Chromium API namespace');}
 }finally{rmSync(directory,{recursive:true,force:true});}
});
