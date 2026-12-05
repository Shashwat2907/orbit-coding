import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deviceAudience,pairingAudience,extensionRequestOrigin,deviceCors} from '../lib/domain/device-policy.ts';
const origin='https://orbit.example',extension='chrome-extension://'+'a'.repeat(32);
const req=(url=origin,headers:Record<string,string>={})=>new Request(url+'/api/extension/device/context',{headers});
test('hosted device audience comes only from exact independent server configuration',()=>{
 assert.equal(deviceAudience(req(),origin,true),origin);
 assert.equal(deviceAudience(req('http://localhost:10000',{host:'orbit.example','x-forwarded-proto':'https'}),origin,true),origin);
 for(const r of [req('https://evil.example',{'x-forwarded-host':'orbit.example'}),req(origin,{host:'evil.example'}),req('http://localhost:10000',{host:'orbit.example'}),req('http://localhost:10000',{'x-forwarded-host':'orbit.example','x-forwarded-proto':'https'})])assert.throws(()=>deviceAudience(r,origin,true));
 assert.throws(()=>deviceAudience(req(),undefined,true));assert.throws(()=>deviceAudience(req(),origin,false));
});
test('loopback pairing keeps its original audience and requires the signed-in page origin',()=>{
 const local='http://localhost:5173';
 assert.equal(pairingAudience(req(local,{origin:local}),local,true),local);
 assert.equal(deviceAudience(req('http://127.0.0.1:5173'),undefined,false),'http://127.0.0.1:5173');
 assert.throws(()=>deviceAudience(req('http://127.0.0.1:5173'),local,true));
 for(const headers of [{},{origin:extension},{origin:'https://evil.example'},{origin,'sec-fetch-site':'cross-site'}] as Record<string,string>[])assert.throws(()=>pairingAudience(req(origin,headers),origin,true));
 assert.equal(pairingAudience(req(origin,{origin}),origin,true),origin);
});
test('hosted requests cannot use preview origin bypass and CORS never grants a web page credentials',()=>{
 const spoof={'x-orbit-preview-device-origin':extension};
 assert.equal(extensionRequestOrigin(req(origin,spoof),origin),null);
 assert.equal(extensionRequestOrigin(req('http://localhost:5173',spoof),'http://localhost:5173'),extension);
 for(const headers of [{origin:'https://evil.example'},spoof,{origin:'null'}])assert.equal(deviceCors(req(origin,headers),new Response(),origin,true).headers.get('Access-Control-Allow-Origin'),null);
 const allowed=deviceCors(req(origin,{origin:extension}),new Response(null,{status:204}),origin,true);
 assert.equal(allowed.headers.get('Access-Control-Allow-Origin'),extension);assert.equal(allowed.headers.get('Access-Control-Allow-Credentials'),null);assert.match(allowed.headers.get('Cache-Control')!,/no-store/);
 assert.equal(deviceCors(req('https://evil.example',{origin:extension}),new Response(),origin,true).headers.get('Access-Control-Allow-Origin'),null);
});

test('Firefox preflights allow only exact extension origins without web credentials or null-origin grants',()=>{
 const firefox='moz-extension://'+crypto.randomUUID();
 const allowed=deviceCors(req(origin,{origin:firefox}),new Response(null,{status:204}),origin,true);
 assert.equal(allowed.headers.get('Access-Control-Allow-Origin'),firefox);assert.equal(allowed.headers.get('Access-Control-Allow-Credentials'),null);
 for(const invalid of ['moz-extension://not-an-installation',firefox+'/',firefox+'.evil.example','null','https://example.com'])assert.equal(deviceCors(req(origin,{origin:invalid}),new Response(),origin,true).headers.get('Access-Control-Allow-Origin'),null);
});

test('Safari preflights allow installation UUIDs without credentials or arbitrary webpage origins',()=>{
 const safari='safari-web-extension://'+crypto.randomUUID().toUpperCase();
 const allowed=deviceCors(req(origin,{origin:safari}),new Response(null,{status:204}),origin,true);
 assert.equal(allowed.headers.get('Access-Control-Allow-Origin'),safari);assert.equal(allowed.headers.get('Access-Control-Allow-Credentials'),null);
 for(const invalid of ['safari-web-extension://not-an-installation',safari+'/',safari+'?x=1',safari+'.evil.example','null','https://example.com'])assert.equal(deviceCors(req(origin,{origin:invalid}),new Response(),origin,true).headers.get('Access-Control-Allow-Origin'),null);
 assert.throws(()=>pairingAudience(req(origin,{origin:safari}),origin,true));
});
