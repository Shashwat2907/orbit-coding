import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {FIREFOX_EXTENSION_ID,SAFARI_EXTENSION_ID} from '../shared/extension-identity.mjs';
const directory=await mkdtemp(join(tmpdir(),'orbit-device-test-'));
const built=await build({stdin:{contents:`export {POST,DELETE} from './app/api/extension/pair/route.ts';export {deviceOwner} from './lib/server/device-access.ts';export {mintDeviceToken} from './lib/domain/device-token.ts';`,resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false,plugins:[{name:'isolated-device-state',setup(api){
 api.onResolve({filter:/(?:^|\/)lib\/server\/identity$|^\.\/store$|^@\/lib\/server\/store$/},args=>({path:args.path.includes('identity')?'identity':'store',namespace:'fixture'}));
 api.onLoad({filter:/.*/,namespace:'fixture'},args=>({contents:args.path==='identity'?`export const independentRuntime=true;export async function getWorkspaceUser(){return globalThis.orbitDeviceFixture.user;}`:`
 export class Conflict extends Error{}
 export function environment(){return globalThis.orbitDeviceFixture.env;}
 export async function hasDeviceGrant(owner,claims){const f=globalThis.orbitDeviceFixture;f.grantReads=(f.grantReads??0)+1;return Boolean(f.states.get(owner)?._extensionDevices?.some(device=>device.id===claims.device&&device.extensionId===claims.extensionId&&device.expiresAt===claims.expiresAt));}
 export async function load(owner){const f=globalThis.orbitDeviceFixture;f.loads++;if(!f.states.has(owner))throw new Error('Unknown fixture account');return structuredClone(f.states.get(owner));}
 export async function save(owner,state,revision){const f=globalThis.orbitDeviceFixture;if(f.states.get(owner).revision!==revision)throw new Conflict();state.revision++;f.states.set(owner,structuredClone(state));}
 `}));
}}]});
const file=join(directory,'device.mjs');await writeFile(file,built.outputFiles[0].contents);
const {POST,DELETE,deviceOwner,mintDeviceToken}=await import(pathToFileURL(file).href);
after(async()=>{delete globalThis.orbitDeviceFixture;await rm(directory,{recursive:true,force:true});});
const alice='00000000-0000-4000-8000-000000000001',bob='00000000-0000-4000-8000-000000000002';
const origin='https://orbit.example',extensionId='a'.repeat(32);
const request=(path,headers={},body)=>new Request(origin+path,{method:body?'POST':'DELETE',headers:{origin,...headers},...(body?{body:JSON.stringify(body)}:{})});
test('real pairing handler and device verifier enforce sign-in, server, account, extension and revocation in isolated storage',async()=>{
 const fixture=globalThis.orbitDeviceFixture={user:null,loads:0,env:{ORBIT_APP_ORIGIN:origin,ORBIT_ALLOWED_USER_IDS:alice+','+bob,CREDENTIAL_KEY:Buffer.alloc(32,1).toString('base64')},states:new Map([alice,bob].map(id=>[id,{revision:1,settings:{theme:'dark'},identity:{handles:{}},_extensionDevices:[]}]))};
 const denied=await POST(request('/api/extension/pair',{'oai-authenticated-user-id':alice},{extensionId}));
 assert.equal(denied.status,401);assert.equal(fixture.loads,0);
 fixture.user={userId:alice};
 const csrf=await POST(request('/api/extension/pair',{origin:'https://evil.example'},{extensionId}));assert.equal(csrf.status,422);assert.equal(fixture.loads,0);
 const paired=await POST(request('/api/extension/pair',{}, {extensionId}));assert.equal(paired.status,200);const grant=await paired.json();assert.equal(grant.direct,true);assert.equal(grant.ownerId,alice);assert.match(paired.headers.get('Cache-Control'),/no-store/);
 const device=(token=grant.token,url=origin,headers={})=>new Request(url+'/api/extension/device/context',{method:'POST',headers:{authorization:'Bearer '+token,origin:'chrome-extension://'+extensionId,...headers}});
 const loadsBeforeVerification=fixture.loads;
 assert.equal(await deviceOwner(device(grant.token,origin,{'X-Orbit-Owner':bob})),alice);
 assert.equal(fixture.loads,loadsBeforeVerification);
 assert.equal(fixture.grantReads,1);
 const [payload,signature]=grant.token.split('.');
 const badSignature=(signature[0]==='A'?'B':'A')+signature.slice(1);
 await assert.rejects(deviceOwner(device(payload+'.'+badSignature)),/Invalid device authorization/);
 const claims=JSON.parse(Buffer.from(payload,'base64url').toString());
 const expired=await mintDeviceToken(fixture.env.CREDENTIAL_KEY,{...claims,expiresAt:Date.now()-1});
 await assert.rejects(deviceOwner(device(expired)),/expired/);
 await assert.rejects(deviceOwner(new Request(origin+'/api/extension/device/context',{headers:{cookie:'fixture-website-session'}})),/Pair this extension/);
 await assert.rejects(deviceOwner(device(grant.token,'https://another.example')),/configured|configuration/);
 await assert.rejects(deviceOwner(device(grant.token,origin,{origin:'chrome-extension://'+'b'.repeat(32)})),/not paired/);
 // Changing the configured server does not make an old token valid there.
 fixture.env.ORBIT_APP_ORIGIN='https://another.example';await assert.rejects(deviceOwner(device(grant.token,'https://another.example')),/another server/);fixture.env.ORBIT_APP_ORIGIN=origin;
 fixture.env.ORBIT_ALLOWED_USER_IDS=bob;await assert.rejects(deviceOwner(device()),/no longer/);fixture.env.ORBIT_ALLOWED_USER_IDS=alice+','+bob;
 assert.equal(fixture.grantReads,1);
 assert.equal(fixture.loads,loadsBeforeVerification);
 const wrongOwner=await mintDeviceToken(fixture.env.CREDENTIAL_KEY,{...claims,owner:bob});
 await assert.rejects(deviceOwner(device(wrongOwner)),/revoked/);
 assert.equal(fixture.grantReads,2);
 fixture.user={userId:bob};const bobPair=await (await POST(request('/api/extension/pair',{}, {extensionId}))).json();assert.equal(await deviceOwner(device(bobPair.token)),bob);assert.equal(await deviceOwner(device()),alice);
 fixture.user={userId:alice};assert.equal((await DELETE(request('/api/extension/pair'))).status,200);await assert.rejects(deviceOwner(device()),/revoked/);assert.equal(await deviceOwner(device(bobPair.token)),bob);
 const renewed=await (await POST(request('/api/extension/pair',{}, {extensionId}))).json();
 assert.equal(await deviceOwner(device(renewed.token)),alice);
 await assert.rejects(deviceOwner(device()),/revoked/);
});

test('Firefox pairs through the real handler without revoking Arc and keeps origin, owner and revocation checks',async()=>{
 const fixture=globalThis.orbitDeviceFixture={user:{userId:alice},loads:0,env:{ORBIT_APP_ORIGIN:origin,ORBIT_ALLOWED_USER_IDS:alice,CREDENTIAL_KEY:Buffer.alloc(32,1).toString('base64')},states:new Map([[alice,{revision:1,settings:{theme:'dark'},identity:{handles:{}},_extensionDevices:[]}]])};
 const arc=await(await POST(request('/api/extension/pair',{}, {extensionId}))).json();
 const extensionOrigin='moz-extension://'+crypto.randomUUID();
 for(const body of [{extensionId:FIREFOX_EXTENSION_ID},{extensionId:FIREFOX_EXTENSION_ID,extensionOrigin:'https://evil.example'},{extensionId,extensionOrigin}])assert.equal((await POST(request('/api/extension/pair',{},body))).status,422);
 const response=await POST(request('/api/extension/pair',{}, {extensionId:FIREFOX_EXTENSION_ID,extensionOrigin}));assert.equal(response.status,200);const grant=await response.json();
 const device=(token,from)=>new Request(origin+'/api/extension/device/context',{method:'POST',headers:{authorization:'Bearer '+token,origin:from}});
 assert.equal(await deviceOwner(device(grant.token,extensionOrigin)),alice);assert.equal(await deviceOwner(device(arc.token,'chrome-extension://'+extensionId)),alice);
 await assert.rejects(deviceOwner(device(grant.token,'moz-extension://'+crypto.randomUUID())),/not paired/);
 assert.equal(fixture.states.get(alice)._extensionDevices.length,2);
 assert.equal((await DELETE(request('/api/extension/pair?deviceId='+grant.deviceId))).status,200);
 await assert.rejects(deviceOwner(device(grant.token,extensionOrigin)),/revoked/);assert.equal(await deviceOwner(device(arc.token,'chrome-extension://'+extensionId)),alice);
});

test('Safari pairing persists its origin-bound grant and preserves other browser installations',async()=>{
 const fixture=globalThis.orbitDeviceFixture={user:{userId:alice},loads:0,env:{ORBIT_APP_ORIGIN:origin,ORBIT_ALLOWED_USER_IDS:alice,CREDENTIAL_KEY:Buffer.alloc(32,1).toString('base64')},states:new Map([[alice,{revision:1,settings:{theme:'dark'},identity:{handles:{}},_extensionDevices:[]}]])};
 const arc=await(await POST(request('/api/extension/pair',{}, {extensionId}))).json();
 const firefoxOrigin='moz-extension://'+crypto.randomUUID();const firefox=await(await POST(request('/api/extension/pair',{}, {extensionId:FIREFOX_EXTENSION_ID,extensionOrigin:firefoxOrigin}))).json();
 const extensionOrigin='safari-web-extension://'+crypto.randomUUID().toUpperCase();
 const response=await POST(request('/api/extension/pair',{}, {extensionId:SAFARI_EXTENSION_ID,extensionOrigin}));assert.equal(response.status,200);const grant=await response.json();
 const device=(token,from)=>new Request(origin+'/api/extension/device/context',{headers:{authorization:'Bearer '+token,origin:from}});
 assert.equal(await deviceOwner(device(grant.token,extensionOrigin)),alice);
 assert.equal(await deviceOwner(device(grant.token,extensionOrigin.toLowerCase())),alice);
 assert.equal(await deviceOwner(device(arc.token,'chrome-extension://'+extensionId)),alice);assert.equal(await deviceOwner(device(firefox.token,firefoxOrigin)),alice);
 await assert.rejects(deviceOwner(device(grant.token,'safari-web-extension://'+crypto.randomUUID())),/not paired/);assert.equal(fixture.states.get(alice)._extensionDevices.length,3);
 assert.equal((await DELETE(request('/api/extension/pair?deviceId='+grant.deviceId))).status,200);await assert.rejects(deviceOwner(device(grant.token,extensionOrigin)),/revoked/);
 assert.equal(await deviceOwner(device(firefox.token,firefoxOrigin)),alice);
});

test('overlapping Safari pair requests do not revoke the grant just issued to the same installation',async()=>{
 const fixture=globalThis.orbitDeviceFixture={user:{userId:alice},loads:0,env:{ORBIT_APP_ORIGIN:origin,ORBIT_ALLOWED_USER_IDS:alice,CREDENTIAL_KEY:Buffer.alloc(32,1).toString('base64')},states:new Map([[alice,{revision:1,settings:{theme:'dark'},identity:{handles:{}},_extensionDevices:[]}]])};
 const extensionOrigin='safari-web-extension://ABCDEF12-ABCD-4ABC-8ABC-ABCDEF123456';
 const pair=async from=>{const response=await POST(request('/api/extension/pair',{}, {extensionId:SAFARI_EXTENSION_ID,extensionOrigin:from}));assert.equal(response.status,200);return response.json();};
 const grants=await Promise.all([pair(extensionOrigin),pair(extensionOrigin.toLowerCase())]);
 const device=token=>new Request(origin+'/api/extension/device/context',{headers:{authorization:'Bearer '+token,origin:extensionOrigin.toLowerCase()}});
 for(const grant of grants)assert.equal(await deviceOwner(device(grant.token)),alice);
 assert.equal(grants[0].deviceId,grants[1].deviceId);assert.equal(grants[0].expiresAt,grants[1].expiresAt);assert.equal(fixture.states.get(alice)._extensionDevices.length,1);
 const revision=fixture.states.get(alice).revision,again=await pair(extensionOrigin);assert.equal(again.deviceId,grants[0].deviceId);assert.equal(again.expiresAt,grants[0].expiresAt);assert.equal(fixture.states.get(alice).revision,revision,'Repeated pairing must not rewrite progress or extend its grant.');
 assert.equal((await DELETE(request('/api/extension/pair?deviceId='+again.deviceId))).status,200);
 for(const grant of [...grants,again])await assert.rejects(deviceOwner(device(grant.token)),/revoked/);
 const fresh=await pair(extensionOrigin);assert.notEqual(fresh.deviceId,again.deviceId);assert.equal(await deviceOwner(device(fresh.token)),alice);
 for(const grant of grants)await assert.rejects(deviceOwner(device(grant.token)),/revoked/);
 const expired=fixture.states.get(alice)._extensionDevices[0];expired.expiresAt=Date.now()-1;
 const renewed=await pair(extensionOrigin);assert.notEqual(renewed.deviceId,fresh.deviceId);assert(renewed.expiresAt>Date.now());
 const changedOrigin='safari-web-extension://ABCDEF12-ABCD-4ABC-8ABC-ABCDEF123457',changed=await pair(changedOrigin);
 await assert.rejects(deviceOwner(device(renewed.token)),/revoked/);
 assert.equal(await deviceOwner(new Request(origin+'/api/extension/device/context',{headers:{authorization:'Bearer '+changed.token,origin:changedOrigin.toLowerCase()}})),alice);
});
