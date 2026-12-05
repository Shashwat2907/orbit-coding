import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {extensionWorkspace} from '../scripts/extension-workspace.mjs';
import {hostedWorkspace} from '../extension/workspace-origin.js';
const source=JSON.parse(await readFile(new URL('../extension/manifest.json',import.meta.url),'utf8'));
test('hosted package adds only its exact HTTPS host and relay; source and permissions remain intact',()=>{
 const before=structuredClone(source),m=extensionWorkspace(source,'https://orbit.example');
 assert.equal(hostedWorkspace(m),'https://orbit.example');assert.deepEqual(m.permissions,source.permissions);
 assert.deepEqual(m.host_permissions,[...source.host_permissions,'https://orbit.example/*']);
 assert.deepEqual(m.content_scripts.find(s=>s.js.includes('relay.js')).matches,[...source.content_scripts.find(s=>s.js.includes('relay.js')).matches,'https://orbit.example/*']);
 assert.deepEqual(source,before);assert.equal(JSON.stringify(m).includes('chatgpt.site'),false);
});
test('local packages cannot silently connect to an old published server or a stored arbitrary URL',()=>{
 for(const value of [undefined,'http://localhost:5173','http://127.0.0.1:5173']){
  const m=extensionWorkspace(source,value);assert.equal(hostedWorkspace(m),null);assert.deepEqual(m,source);
 }
 for(const value of ['http://orbit.example','https://user:pass@orbit.example','https://orbit.example/path','https://orbit.example?key=bad','https://*.example','https://orbit.example:8443'])assert.throws(()=>extensionWorkspace(source,value));
 assert.equal(hostedWorkspace({homepage_url:'https://evil.example/path'}),null);
});
