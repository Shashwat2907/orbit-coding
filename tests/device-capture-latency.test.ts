import {test} from 'node:test';
import assert from 'node:assert/strict';
import {z} from 'zod';
import {moduleAt} from './fixtures/module-at.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import type {Workspace} from '../lib/domain/types';
import * as receipt from '../lib/server/capture-receipt.ts';
import {problemIdentity} from '../lib/domain/problem-history.ts';
import * as transferContext from '../lib/server/transfer-context.ts';

const input={provider:'leetcode',providerId:'123',problemUrl:'https://leetcode.com/problems/subsets/',title:'Subsets',verdict:'Accepted',timestamp:'2026-11-04T00:00:00.000Z',language:'cpp'};
function fixture(options:{denied?:boolean;duplicate?:boolean;receiptUnavailable?:boolean}={}){
 let authorizations=0,loads=0,projections=0,serializations=0,writes=0;
 const syncCalls:{owner:string;options:import('../lib/server/synchronization').SyncOptions}[]=[];
 const stored=initialWorkspace();stored.messages=Array.from({length:500},(_,i)=>({id:'fixture-'+i,role:'assistant',text:'synthetic fixture '.repeat(500),timestamp:input.timestamp,conversationId:'general',intent:'hint',evidenceIds:[]}));
 class Conflict extends Error{};class HttpError extends Error{status:number;constructor(status:number,message:string){super(message);this.status=status;}}
 const http={endpoint:async(run:()=>Promise<Response>)=>{try{return await run();}catch(error){return Response.json({error: error instanceof Error?error.message:'Fixture error'},{status:error instanceof z.ZodError?400:error instanceof HttpError?error.status:422});}},owner:async()=>{authorizations++;if(options.denied)throw new HttpError(401,'Pair this extension.');return 'owner';},body:(r:Request)=>r.json(),json:(value:unknown,status=200)=>{serializations+=Buffer.byteLength(JSON.stringify(value));return Response.json(value,{status});},HttpError};
 const dependencies={'@/lib/server/http':http,'@/lib/server/store':{Conflict,probeCaptureReceipt:async()=>{if(options.receiptUnavailable)throw new Error('Retry proof unavailable');return null;},load:async()=>{loads++;return structuredClone(stored);},save:async(_owner:string,s:Workspace)=>{writes++;return s;}},'@/lib/server/credentials':{publicState:(s:Workspace)=>{projections++;return s;}},'@/lib/server/capture':{canonical:problemIdentity,capture:async(s:Workspace)=>{if(options.duplicate)return false;s.attempts.push({...input,provider:'leetcode',id:'new-attempt',assistance:'Unknown'});return true;}},'./capture-receipt.ts':receipt,zod:{z}};
 const service=moduleAt<typeof import('../lib/server/capture-request.ts')>('lib/server/capture-request.ts',dependencies);
 const synchronization={synchronize:async(owner:string,options:import('../lib/server/synchronization').SyncOptions)=>{
  syncCalls.push({owner,options});return {running:true,skipped:'idle'};
 }};
 const modules={...dependencies,'@/lib/server/capture-request':service,'@/lib/server/synchronization':synchronization,'@/lib/server/voice':{},'@/lib/server/speech':{},'@/app/api/capture/profile/route':{},'@/app/api/editor/route':{},'@/lib/server/coaching-request':{},'@/lib/domain/chat-library':{},'@/lib/server/device-access':{corsDeviceResponse:(_r:Request,response:Response)=>response},'@/lib/server/transfer-context':transferContext};
 const device=moduleAt<typeof import('../app/api/extension/device/[operation]/route.ts')>('app/api/extension/device/[operation]/route.ts',modules);
 const website=moduleAt<typeof import('../app/api/capture/route.ts')>('app/api/capture/route.ts',modules);
 const request=(body:unknown=input,owner='owner')=>new Request('https://orbit.example/api/extension/device/capture',{method:'POST',headers:{'X-Orbit-Owner':owner},body:JSON.stringify(body)});
 return {device,website,request,syncCalls,counts:()=>({authorizations,loads,projections,serializations,writes})};
}

test('the device sync route identifies an extension poll to synchronization',async()=>{
 const f=fixture();
 const request=new Request('https://orbit.example/api/extension/device/sync',{method:'POST'});
 const response=await f.device.POST(request,{params:Promise.resolve({operation:'sync'})});
 assert.equal(response.status,200);
 assert.deepEqual(await response.json(),{ok:true,running:true,skipped:'idle'});
 assert.equal(f.syncCalls.length,1);
 const [{owner,options}]=f.syncCalls;
 assert.equal(owner,'owner');
 assert.equal(options.source,'device');
 assert.equal(options.skipIdle,true);
 assert.equal(options.signal,request.signal);
});
test('device capture validates once and commits without serializing unrelated chat history',async t=>{
 const f=fixture(),response=await f.device.POST(f.request(),{params:Promise.resolve({operation:'capture'})});
 assert.equal(response.status,200);assert.match(response.headers.get('Server-Timing')||'',/^capture;dur=\d+\.\d, load;dur=\d+\.\d, prepare;dur=\d+\.\d, commit;dur=\d+\.\d$/);assert.deepEqual(await response.json(),{ok:true});assert.deepEqual(f.counts(),{authorizations:1,loads:1,projections:0,serializations:11,writes:1});
 t.diagnostic('Synthetic large-history device request: one authorization, no public projection, 11 serialized JSON bytes. This is not a measured live-device latency.');
});
test('website capture retains its full workspace response and duplicate device delivery stays acknowledged',async()=>{
 const full=fixture(),response=await full.website.POST(full.request());assert.equal(response.status,200);const state=await response.json() as Workspace;assert.equal(state.messages.length,500);assert.equal(state.attempts[0].id,'new-attempt');assert.equal(full.counts().projections,1);assert(full.counts().serializations>4_000_000);
 const duplicate=fixture({duplicate:true}),ack=await duplicate.device.POST(duplicate.request(),{params:Promise.resolve({operation:'capture'})});assert.match(ack.headers.get('Server-Timing')||'',/commit;dur=0\.0$/);assert.deepEqual(await ack.json(),{ok:true,duplicate:true});assert.equal(duplicate.counts().writes,0);assert.equal(duplicate.counts().projections,0);
});
test('compact device capture still rejects missing authorization, wrong owner and invalid platform data before storage',async()=>{
 const denied=fixture({denied:true}),response=await denied.device.POST(denied.request(),{params:Promise.resolve({operation:'capture'})});assert.equal(response.status,401);assert.equal(denied.counts().loads,0);
 const wrong=fixture(),conflict=await wrong.device.POST(wrong.request(input,'another-owner'),{params:Promise.resolve({operation:'capture'})});assert.equal(conflict.status,409);assert.equal(wrong.counts().loads,0);
 for(const data of [{...input,provider:'untrusted'},{...input,code:'a'.repeat(100001)},{...input,unexpected:true}]){
  const f=fixture(),invalid=await f.device.POST(f.request(data),{params:Promise.resolve({operation:'capture'})});assert.equal(invalid.status,400);assert.equal(f.counts().loads,0);assert.equal(f.counts().writes,0);
 }
});

test('an unavailable receipt probe still permits a normal compact capture',async()=>{
 const f=fixture({receiptUnavailable:true});
 const result=await f.device.POST(f.request(),{params:Promise.resolve({operation:'capture'})});
 assert.deepEqual(await result.json(),{ok:true});
 assert.equal(f.counts().loads,1);
 assert.equal(f.counts().writes,1);
});
