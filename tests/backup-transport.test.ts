import test from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {z} from 'zod';
import * as transport from '../lib/domain/backup-transport.ts';
import {HttpError} from '../lib/server/http-error.ts';
import {moduleAt} from './fixtures/module-at.ts';

const request=(body:BodyInit,type=transport.BACKUP_GZIP_TYPE)=>new Request('https://orbit.example/api/restore',{method:'POST',headers:{'Content-Type':type},body});
test('backup transfer supports JSON archives larger than a function payload without changing their contents',async()=>{
 const archive={revision:27,backup:{version:1,code:'// C++ source\n'.repeat(400_000),sourceFiles:{missing:[{kind:'attempt',id:'missing-source'}]}}};
 assert(new TextEncoder().encode(JSON.stringify(archive)).length>4_500_000);
 const body=await transport.compressBackup(archive);
 assert(body.size<transport.BACKUP_TRANSFER_LIMIT);assert.equal(body.type,transport.BACKUP_GZIP_TYPE);
 assert.deepEqual(await transport.readBackupTransfer(request(body)),archive);
 assert.deepEqual(await transport.readBackupTransfer(request(JSON.stringify(archive),'application/json')),archive);
});
test('backup transfer rejects oversized compressed bodies and bounded decompression rejects expansion attacks',async()=>{
 const tooLarge=new Uint8Array(transport.BACKUP_TRANSFER_LIMIT+1);
 await assert.rejects(transport.readBackupTransfer(request(tooLarge)),{status:413});
 const expansion=gzipSync(' '.repeat(transport.BACKUP_JSON_LIMIT+1));
 await assert.rejects(transport.readBackupTransfer(request(expansion)),{status:413});
 await assert.rejects(transport.compressBackup({text:' '.repeat(transport.BACKUP_JSON_LIMIT)}),{status:413});
});
test('damaged gzip and invalid UTF-8/JSON produce useful errors',async()=>{
 for(const body of [new Uint8Array([1,2,3]),gzipSync('{"cut":').subarray(0,15)]){
  await assert.rejects(transport.readBackupTransfer(request(body)),{status:400});
 }
 for(const body of ['{broken',new Uint8Array([0xff])])await assert.rejects(transport.readBackupTransfer(request(body,'application/json')),{status:400});
});
test('bounded plain uploads cancel their input stream when the limit is exceeded',async()=>{
 let cancelled=false;
 const stream=new ReadableStream<Uint8Array>({pull(controller){controller.enqueue(new Uint8Array(1_000_000));},cancel(){cancelled=true;}});
 await assert.rejects(transport.readBackupTransfer(new Response(stream)),{status:413});assert(cancelled);
});

const endpoint=async(fn:()=>Promise<Response>)=>{try{return await fn();}catch(error){return Response.json({error:String(error)},{status:error instanceof HttpError?error.status:422});}};
test('restore authenticates before decoding and preserves revision, validation and save order',async()=>{
 let authenticated=true,reads=0,saves=0,restores=0;
 const route=moduleAt<typeof import('../app/api/restore/route.ts')>('app/api/restore/route.ts',{
  '@/lib/server/http':{endpoint,owner:async(_r:Request,write:boolean)=>{assert(write);if(!authenticated)throw new HttpError(401,'Sign in');return 'owner';},json:Response.json,version:z.number().int().positive(),HttpError},
  '@/lib/server/store':{load:async()=>{reads++;return {revision:7};},save:async(id:string,next:unknown,revision:number)=>{assert.equal(id,'owner');assert.equal(revision,7);saves++;return next;}},
  '@/lib/server/backup':{restoreBackup:async(_id:string,_current:unknown,backup:unknown)=>{restores++;assert.deepEqual(backup,{version:1});return {revision:8};}},
  '@/lib/server/credentials':{publicState:(s:unknown)=>s},'@/lib/domain/backup-transport':transport,'zod':{z},
 });
 authenticated=false;assert.equal((await route.POST(request('bad gzip'))).status,401);assert.equal(reads,0);
 authenticated=true;assert.equal((await route.POST(request('bad gzip'))).status,400);assert.equal(reads,0);
 assert.equal((await route.POST(request(await transport.compressBackup({revision:6,backup:{version:1}})))).status,422);assert.equal(saves,0);assert.equal(restores,0);
 const response=await route.POST(request(await transport.compressBackup({revision:7,backup:{version:1}})));
 assert.equal(response.status,200);assert.deepEqual(await response.json(),{revision:8});assert.equal(saves,1);assert.equal(restores,1);
});
test('export negotiates compressed transfer, keeps legacy JSON and private cache headers',async()=>{
 const archive={version:1,code:'source',sourceFiles:{missing:[]}};
 const route=moduleAt<typeof import('../app/api/export/route.ts')>('app/api/export/route.ts',{
  '@/lib/server/http':{endpoint,owner:async()=> 'owner',json:(v:unknown)=>Response.json(v),HttpError},
  '@/lib/server/store':{load:async()=>({})},'@/lib/server/backup':{exportBackup:async()=>archive},'@/lib/domain/backup-transport':transport,
 });
 const packed=await route.GET(new Request('https://orbit.example/api/export',{headers:{Accept:transport.BACKUP_GZIP_TYPE}}));
 assert.equal(packed.headers.get('cache-control'),'private, no-store');assert.equal(packed.headers.get('vary'),'Accept');
 assert.deepEqual(await transport.readBackupTransfer(packed),archive);
 const legacy=await route.GET(new Request('https://orbit.example/api/export'));assert.deepEqual(await legacy.json(),archive);
});
