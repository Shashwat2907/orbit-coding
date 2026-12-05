import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,cpSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import vm from 'node:vm';
import {safariManifest,prepareSafariExtension} from '../scripts/extension-safari.mjs';
import {validateExtensionScripts} from '../scripts/extension-validation.mjs';
import {SAFARI_EXTENSION_ID} from '../shared/extension-identity.mjs';
const source=JSON.parse(readFileSync(new URL('../extension/manifest.json',import.meta.url),'utf8'));
test('Safari uses supported script registration and removes Firefox metadata without modifying source',()=>{
 const before=structuredClone(source),manifest=safariManifest({...source,browser_specific_settings:{gecko:{id:'fixture'}},update_url:'https://example.com/update'});
 assert.deepEqual(source,before);assert.equal(manifest.browser_specific_settings,undefined);assert.equal(manifest.update_url,undefined);
 assert(manifest.permissions.includes('scripting'));assert.deepEqual(manifest.background,{service_worker:'background-safari.js'});
 assert(manifest.content_scripts.every(s=>!s.world&&!s.include_globs));assert.equal(manifest.content_scripts[0].run_at,'document_start');
 assert.deepEqual(manifest.host_permissions,['https://leetcode.com/*','https://codeforces.com/*','http://localhost/*','http://127.0.0.1/*']);
});
test('Safari browser-only background retains real sender checks, registers editor bridges and pairs exact origins',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'orbit-safari-'));
 try{
  cpSync(new URL('../extension',import.meta.url),directory,{recursive:true,filter:p=>!p.endsWith('/assets')&&!p.endsWith('/guide-assets')});
  const hosted=structuredClone(source);hosted.homepage_url='https://orbit.example/';hosted.host_permissions.push('https://orbit.example/*');hosted.content_scripts.at(-1).matches.push('https://orbit.example/*');
  for(const script of hosted.content_scripts)script.js=script.js.map(file=>file==='guide-assets/guide.js'?'guide.js':file);
  writeFileSync(join(directory,'manifest.json'),JSON.stringify(hosted));await prepareSafariExtension(directory);validateExtensionScripts(directory);
  const manifest=JSON.parse(readFileSync(join(directory,'manifest.json'),'utf8'));
  const origin='safari-web-extension://00000000-0000-4000-8000-0000000000AA',runtimeId=SAFARI_EXTENSION_ID+'.TESTTEAM';
  const storage={workspaceTarget:'hosted'},listeners=[],injected=[],registered=[],sent=[];
  const browser={runtime:{id:runtimeId,getManifest:()=>manifest,getURL:path=>origin+'/'+path,onMessage:{addListener:fn=>listeners.push(fn)}},storage:{local:{get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(key=>[key,storage[key]])),set:async row=>Object.assign(storage,row)}},tabs:{query:async()=>[{id:1,url:'https://orbit.example/'}],sendMessage:async(id,message)=>{sent.push(message);return {ok:true,ownerId:'owner',token:'fixture',expiresAt:Date.now()+60000};},onUpdated:{addListener(){}}},alarms:{create(){},onAlarm:{addListener(){}}},scripting:{getRegisteredContentScripts:async()=>[],registerContentScripts:async scripts=>registered.push(...scripts),executeScript:async config=>injected.push(config)}};
  vm.runInNewContext(readFileSync(join(directory,'background-safari.js'),'utf8'),{browser,crypto,URL,TextEncoder,AbortSignal,setTimeout,clearTimeout});
  const send=async(message,sender)=>new Promise(resolve=>{let handled=false;for(const fn of listeners)if(fn(message,sender,resolve)===true)handled=true;if(!handled)resolve(undefined);});
  await send({type:'flush'},{id:runtimeId});assert.equal(sent[0].extensionId,SAFARI_EXTENSION_ID);assert.equal(sent[0].extensionOrigin,origin);
  assert.equal(storage.ownerId,'owner');assert.equal(registered.length,2);assert(registered.every(s=>s.world==='MAIN'));assert.equal(registered[0].runAt,'document_start');
  assert.equal((await send({type:'safari-main-world'},{id:runtimeId,frameId:0,tab:{id:2,url:'https://leetcode.com/problems/two-sum/'}})).ok,true);
  assert.deepEqual(JSON.parse(JSON.stringify(injected[0])),{target:{tabId:2,frameIds:[0]},world:'MAIN',files:['platform-bridge.js','editor.js']});
  for(const sender of [{id:'wrong',frameId:0,tab:{id:2,url:'https://leetcode.com/'}},{id:runtimeId,frameId:1,tab:{id:2,url:'https://leetcode.com/'}},{id:runtimeId,frameId:0,tab:{id:2,url:'https://leetcode.com.evil.example/'}}])assert.equal((await send({type:'safari-main-world'},sender)).ok,false);
  assert.equal(injected.length,1);
  const relay=readFileSync(join(directory,'relay.js'),'utf8');
  for(const page of ['http://localhost:5173','http://localhost:5198','http://localhost.evil.example:5173','https://orbit.example','https://evil.example']){
   let attached=false;vm.runInNewContext(relay,{browser:{runtime:{getManifest:()=>manifest,getURL:path=>origin+'/'+path,onMessage:{addListener(){attached=true;}}}},location:{origin:page}});
   assert.equal(attached,['http://localhost:5173','https://orbit.example'].includes(page),page);
  }
  for(const file of ['background-safari.js','popup.js','guide.js','relay.js'])assert(!/\bchrome\.(?:runtime|storage|tabs)/.test(readFileSync(join(directory,file),'utf8')),file);
 }finally{rmSync(directory,{recursive:true,force:true});}
});
