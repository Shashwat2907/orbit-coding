import {test} from 'node:test';import assert from 'node:assert/strict';
import {mintDeviceToken,verifyDeviceToken} from '../lib/domain/device-token.ts';
import {FIREFOX_EXTENSION_ID,SAFARI_EXTENSION_ID} from '../shared/extension-identity.mjs';
const secret=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))),extensionId='a'.repeat(32),audience='http://localhost:5173';
test('device authorization validates scope, expiry, original extension and signature',async()=>{const claims={owner:'owner',device:crypto.randomUUID(),extensionId,audience,expiresAt:1000},token=await mintDeviceToken(secret,claims);assert.equal((await verifyDeviceToken(secret,token,audience,'chrome-extension://'+extensionId,900)).owner,'owner');await assert.rejects(verifyDeviceToken(secret,token,audience,null,1000),/expired/);await assert.rejects(verifyDeviceToken(secret,token,'http://127.0.0.1:5173',null,900),/another server/);await assert.rejects(verifyDeviceToken(secret,token,audience,'chrome-extension://'+'b'.repeat(32),900),/not paired/);const parts=token.split('.');parts[0]=btoa(JSON.stringify({...claims,owner:'other'})).replace(/=/g,'');await assert.rejects(verifyDeviceToken(secret,parts.join('.'),audience,null,900),/Invalid/);});

test('Firefox grants bind the add-on ID and exact per-installation origin without weakening Chromium grants',async()=>{
 const origin='moz-extension://'+crypto.randomUUID(),claims={owner:'owner',device:crypto.randomUUID(),extensionId:FIREFOX_EXTENSION_ID,extensionOrigin:origin,audience,expiresAt:1000};
 const token=await mintDeviceToken(secret,claims);assert.equal((await verifyDeviceToken(secret,token,audience,origin,900)).extensionOrigin,origin);
 for(const other of ['moz-extension://'+crypto.randomUUID(),'chrome-extension://'+extensionId,'https://example.com','null'])await assert.rejects(verifyDeviceToken(secret,token,audience,other,900),/not paired/);
 for(const malformed of [{...claims,extensionOrigin:undefined},{...claims,extensionId:'someone-else@example.com'},{...claims,extensionOrigin:'https://example.com'},{...claims,extensionOrigin:origin+'/path'},{...claims,extensionId,extensionOrigin:origin}])await assert.rejects(verifyDeviceToken(secret,await mintDeviceToken(secret,malformed),audience,null,900),/Invalid extension/);
});

test('Safari grants bind the fixed Orbit protocol ID and exact installation origin',async()=>{
 const origin='safari-web-extension://'+crypto.randomUUID().toUpperCase(),claims={owner:'owner',device:crypto.randomUUID(),extensionId:SAFARI_EXTENSION_ID,extensionOrigin:origin,audience,expiresAt:1000};
 const token=await mintDeviceToken(secret,claims);assert.equal((await verifyDeviceToken(secret,token,audience,origin,900)).extensionOrigin,origin);
 for(const other of ['safari-web-extension://'+crypto.randomUUID(),'moz-extension://'+crypto.randomUUID(),'https://example.com','null'])await assert.rejects(verifyDeviceToken(secret,token,audience,other,900),/not paired/);
 for(const malformed of [{...claims,extensionOrigin:undefined},{...claims,extensionId:SAFARI_EXTENSION_ID+'.TEAM'},{...claims,extensionOrigin:origin+'/path'},{...claims,extensionOrigin:'safari-web-extension://not-a-uuid'},{...claims,extensionId:FIREFOX_EXTENSION_ID}])await assert.rejects(verifyDeviceToken(secret,await mintDeviceToken(secret,malformed),audience,null,900),/Invalid extension/);
});

test('Safari accepts different letter casing of the same UUID, including existing grants, while rejecting another UUID',async()=>{
 const uuid='ABCDEF12-ABCD-4ABC-8ABC-ABCDEF123456',base={owner:'owner',device:crypto.randomUUID(),extensionId:SAFARI_EXTENSION_ID,audience,expiresAt:1000};
 for(const stored of [uuid,uuid.toLowerCase()]){
  const token=await mintDeviceToken(secret,{...base,extensionOrigin:'safari-web-extension://'+stored});
  for(const incoming of [uuid,uuid.toLowerCase(),'aBcDeF12-aBcD-4aBc-8aBc-AbCdEf123456'])assert.equal((await verifyDeviceToken(secret,token,audience,'safari-web-extension://'+incoming,900)).owner,'owner');
  for(const other of ['safari-web-extension://ABCDEF12-ABCD-4ABC-8ABC-ABCDEF123457','safari-web-extension://'+uuid+'/', 'safari-web-extension://'+uuid+':443','safari-web-extension://'+uuid+'?x=1','safari-web-extension://'+uuid+'.example.com','moz-extension://'+uuid.toLowerCase(),'null'])await assert.rejects(verifyDeviceToken(secret,token,audience,other,900),/not paired/);
 }
});
