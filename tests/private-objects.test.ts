import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {SupabaseClient} from '@supabase/supabase-js';
import {SupabasePrivateObjects, copyOwnedObjects, objectDigest, ownedObjectKey} from '../lib/server/private-objects.ts';
const owner = '00000000-0000-4000-8000-000000000001';
export function storageFixture() {
  const values = new Map<string,Uint8Array>();
  const state = {public:false, calls:0, failUpload:false, failDelete:false};
  const client = {storage:{getBucket:async()=>{state.calls++;return {data:{public:state.public},error:null};},from:()=>({
    download:async(key:string)=>{state.calls++;return values.has(key)?{data:new Blob([new Uint8Array(values.get(key)!)]),error:null}:{data:null,error:{statusCode:'404'}};},
    upload:async(key:string,body:Blob,options:{upsert:boolean})=>{state.calls++;assert.equal(options.upsert,false);if(state.failUpload)return {error:{statusCode:'503'}};if(values.has(key))return {error:{statusCode:'409'}};values.set(key,new Uint8Array(await body.arrayBuffer()));return {error:null};},
    remove:async(keys:string[])=>{state.calls++;if(state.failDelete)return {error:{statusCode:'503'}};keys.forEach(key=>values.delete(key));return {error:null};},
  })}};
  return {values,state,objects:new SupabasePrivateObjects(client as unknown as SupabaseClient,'orbit-private')};
}
test('private object access denies foreign owners and ambiguous paths before any request',async()=>{
  const {objects,state}=storageFixture();
  for(const key of ['someone/attempts/a.txt',owner+'/attempts/../a',owner+'/attempts/%2e%2e/a',owner+'/attempts//a',owner+'/replay/a\\b',owner+'/other/a']) await assert.rejects(objects.get(owner,key));
  assert.equal(state.calls,0);
  assert.throws(()=>ownedObjectKey('not-uuid','not-uuid/attempts/a'));
});
test('private immutable uploads retry identical bytes and never overwrite different code',async()=>{
  const {objects,values,state}=storageFixture(),key=owner+'/attempts/a.txt',bytes=new TextEncoder().encode('int x = 1;');
  await objects.putImmutable(owner,key,bytes,'text/plain');
  await objects.putImmutable(owner,key,bytes,'text/plain');
  await assert.rejects(objects.putImmutable(owner,key,new TextEncoder().encode('changed'),'text/plain'),/verification failed/);
  assert.deepEqual(values.get(key),bytes);
  state.failUpload=true;await assert.rejects(objects.putImmutable(owner,owner+'/attempts/b.txt',bytes,'text/plain'),/could not be saved/);
});
test('public bucket and failed reads are not treated as usable private storage',async()=>{
  const {objects,state}=storageFixture();state.public=true;
  await assert.rejects(objects.get(owner,owner+'/attempts/a'),/misconfigured/);
  await assert.rejects(objects.putImmutable(owner,owner+'/attempts/a',new Uint8Array(),'text/plain'),/misconfigured/);
});
test('replay cleanup validates the complete batch and never deletes submitted code',async()=>{
  const {objects,values,state}=storageFixture();
  const replay=owner+'/replay/a.json',code=owner+'/attempts/a.txt';values.set(replay,new Uint8Array());values.set(code,new Uint8Array());
  await assert.rejects(objects.removeReplay(owner,[replay,code]));assert.equal(state.calls,0);assert.equal(values.has(replay),true);
  state.failDelete=true;await assert.rejects(objects.removeReplay(owner,[replay]));assert.equal(values.has(replay),true);
  state.failDelete=false;await objects.removeReplay(owner,[replay]);assert.equal(values.has(code),true);assert.equal(values.has(replay),false);
});
test('object migration requires explicit owner and verified bytes; interrupted copies can resume safely',async()=>{
  const {objects,values}=storageFixture(),bytes=new TextEncoder().encode('saved code');
  const entry={sourceKey:'legacy-owner/attempts/a.txt',sha256:objectDigest(bytes),bytes:bytes.length,contentType:'text/plain' as const};
  const input={sourceOwner:'legacy-owner',targetOwner:owner,entries:[entry],readSource:async()=>bytes,target:objects};
  const mapping=await copyOwnedObjects(input);assert.equal(mapping.get(entry.sourceKey),owner+'/attempts/a.txt');
  await copyOwnedObjects(input);assert.equal(values.size,1);
  await assert.rejects(copyOwnedObjects({...input,entries:[{...entry,sha256:'0'.repeat(64)}]}),/changed/);
  await assert.rejects(copyOwnedObjects({...input,readSource:async()=>null}),/missing/);
  await assert.rejects(copyOwnedObjects({...input,entries:[entry,{...entry,sourceKey:'foreign/attempts/b.txt'}]}),/manifest/);
  assert.equal(values.size,1);
});
