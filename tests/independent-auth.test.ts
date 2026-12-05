import {test} from 'node:test';
import assert from 'node:assert/strict';
import {privateUserAllowed,safeReturnPath,configuredOrigin,sameOriginWrite,canonicalLocalAuthUrl} from '../lib/auth/policy.ts';

test('local sign-in GETs normalize loopback names while POSTs and external hosts remain untrusted',()=>{
 const origin='http://127.0.0.1:5174';
 assert.equal(canonicalLocalAuthUrl(new Request('http://localhost:5174/signin?return_to=%2Fsetup%2Fverify'),origin),origin+'/signin?return_to=%2Fsetup%2Fverify');
 assert.equal(canonicalLocalAuthUrl(new Request('http://localhost:5174/setup/verify'),origin),origin+'/setup/verify');
 assert.equal(canonicalLocalAuthUrl(new Request('http://localhost:5174/signin?error=invalid&return_to=%2F'),origin),origin+'/signin?error=invalid&return_to=%2F');
 assert.equal(canonicalLocalAuthUrl(new Request('http://localhost:5174/signin',{headers:{host:'127.0.0.1:5174'}}),origin),null);
 assert.equal(canonicalLocalAuthUrl(new Request('http://127.0.0.1:5174/signin',{headers:{host:'localhost:5174'}}),origin),origin+'/signin');
 for(const url of [origin+'/signin','https://evil.test/signin','http://localhost:5173/signin','http://localhost:5174/api/workspace'])assert.equal(canonicalLocalAuthUrl(new Request(url),origin),null);
 const post=new Request('http://localhost:5174/auth/session',{method:'POST',headers:{origin:'http://localhost:5174'}});
 assert.equal(canonicalLocalAuthUrl(post,origin),null);assert.equal(sameOriginWrite(post,origin),false);
});
const owner='00000000-0000-4000-8000-000000000001';
const other='00000000-0000-4000-8000-000000000002';
test('private pilot access is exact, denies absent configuration and never uses profile metadata',()=>{
 assert.equal(privateUserAllowed(owner,undefined),false);
 assert.equal(privateUserAllowed(owner,''),false);
 assert.equal(privateUserAllowed(owner,'*'),false);
 assert.equal(privateUserAllowed(owner,` ${owner}, ${other} `),true);
 assert.equal(privateUserAllowed(other,owner),false);
 assert.equal(privateUserAllowed('Sites-owner',owner),false);
});
test('login returns only to a local non-auth route',()=>{
 for(const value of [undefined,'https://evil.test','//evil.test','/\\evil.test','/auth/session','/signin','/signin-with-chatgpt','/callback','/a\r\nLocation: bad'])assert.equal(safeReturnPath(value),'/');
 assert.equal(safeReturnPath('/?view=tracker&record=123#attempt'), '/?view=tracker&record=123#attempt');
});
test('credential posts need the configured origin, not a forged forwarding header',()=>{
 const origin=configuredOrigin('https://orbit.example');
 assert.equal(sameOriginWrite(new Request('https://orbit.example/auth/session',{headers:{origin}}),origin),true);
 const rejectedHeaders:Record<string,string>[]=[{},{origin:'https://evil.test','x-forwarded-host':'orbit.example'},{origin,'sec-fetch-site':'cross-site'}];
 for(const headers of rejectedHeaders)assert.equal(sameOriginWrite(new Request('https://orbit.example/auth/session',{headers}),origin),false);
 assert.equal(configuredOrigin('http://127.0.0.1:5174'),'http://127.0.0.1:5174');
 for(const value of [undefined,'http://orbit.example','https://user:password@orbit.example','https://orbit.example/path','https://orbit.example?next=bad'])assert.throws(()=>configuredOrigin(value));
});

test('new independent workspace contains no personal history, grants, accounts or consent',async()=>{
 const {initialWorkspace}=await import('../lib/server/initial-workspace-node.ts');
 const a=initialWorkspace(),b=initialWorkspace();
 assert.deepEqual(a.identity?.handles,{});
 for(const key of ['tasks','problems','checks','attempts','sessions','messages','jobs'] as const)assert.equal(a[key].length,0);
 assert.equal(a._credentials,undefined);assert.equal(a._extensionDevices,undefined);
 assert.equal(a.settings.aiConsent,false);assert.equal(a.settings.reminders,false);
 assert.equal(JSON.stringify(a).includes('Shashwat'),false);
 a.identity!.name='First account';assert.equal(b.identity?.name,'Your workspace');
});
