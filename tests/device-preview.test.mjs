import test from 'node:test';
import assert from 'node:assert/strict';
import {adaptDevicePreview,DEVICE_ORIGIN_HEADER} from '../build/extension-device-preview.mjs';
const origin='chrome-extension://'+'a'.repeat(32);
function fixture(url='/api/extension/device/context',host='127.0.0.1:5173',source=origin,authorization='Bearer test.token') {
 return {url,headers:{host,origin:source,authorization,[DEVICE_ORIGIN_HEADER]:'spoofed'},rawHeaders:['Origin',source,DEVICE_ORIGIN_HEADER,'spoofed']};
}
test('only loopback device endpoints carry extension origin past the dev guard',()=>{
 const valid=fixture();adaptDevicePreview(valid);assert.equal(valid.headers.origin,undefined);assert.equal(valid.headers[DEVICE_ORIGIN_HEADER],origin);
 assert.deepEqual(valid.rawHeaders,[DEVICE_ORIGIN_HEADER,origin]);
 for(const r of [fixture('/api/coach'),fixture('/api/extension/pair'),fixture('/api/extension/device/context','orbit.example'),fixture(undefined,undefined,'https://evil.example'),fixture(undefined,undefined,undefined,'')]) {
  const source=r.headers.origin;adaptDevicePreview(r);assert.equal(r.headers.origin,source);assert.equal(r.headers[DEVICE_ORIGIN_HEADER],undefined);assert.deepEqual(r.rawHeaders,['Origin',source]);
 }
});
