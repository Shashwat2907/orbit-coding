import {test} from 'node:test';
import assert from 'node:assert/strict';
import {moduleAt} from './fixtures/module-at.ts';
import * as transferContext from '../lib/server/transfer-context.ts';
test('device speech keeps authentication/CORS and legacy JSON while opting into a cancellable audio stream',async()=>{
 const calls:{kind:string;owner:string;value:unknown;signal?:AbortSignal}[]=[];let auth=0,cors=0;
 const route=moduleAt<typeof import('../app/api/extension/device/[operation]/route.ts')>('app/api/extension/device/[operation]/route.ts',{
  '@/lib/server/http':{endpoint:async(run:()=>Promise<Response>)=>{try{return await run();}catch{return Response.json({error:'Pair required'},{status:401});}},owner:async(r:Request)=>{auth++;if(r.headers.get('Authorization')!=='Bearer fixture')throw Error('Pair required');return 'owner';},body:(r:Request)=>r.json(),json:Response.json},
  '@/lib/server/speech':{speechRequest:async(r:Request,owner:string)=>{
   const value=await r.json();const stream=r.headers.get('Accept')==='application/x-ndjson';
   calls.push({kind:stream?'stream':'json',owner,value,signal:r.signal});
   return stream?new Response('{"type":"done"}\n',{headers:{'Content-Type':'application/x-ndjson'}}):Response.json({ok:true,data:'fixture'});
  }},
  '@/lib/server/device-access':{corsDeviceResponse:(_:Request,r:Response)=>{cors++;r.headers.set('X-Fixture-Cors','checked');return r;}},
  '@/lib/server/transfer-context':transferContext,
  '@/lib/server/synchronization':{},'@/lib/server/voice':{},'@/lib/server/store':{},'@/lib/server/capture-request':{},'@/app/api/capture/profile/route':{},'@/app/api/editor/route':{},'@/lib/server/coaching-request':{},'@/lib/domain/chat-library':{},
 });
 const send=(accept?:string,signed=true,value:unknown={text:'Saved answer.'})=>route.POST(new Request('https://orbit.invalid/api/extension/device/speech',{method:'POST',headers:{...(signed?{Authorization:'Bearer fixture'}:{}),...(accept?{Accept:accept}:{})},body:JSON.stringify(value)}),{params:Promise.resolve({operation:'speech'})});
 assert.equal((await send('application/x-ndjson',false)).status,401);assert.equal(calls.length,0);
 const legacy=await send();assert.equal((await legacy.json() as {ok:boolean}).ok,true);assert.equal(calls[0].kind,'json');
 const stream=await send('application/x-ndjson');assert.match(stream.headers.get('Content-Type')!,/ndjson/);assert.equal(stream.headers.get('X-Fixture-Cors'),'checked');assert.equal(await stream.text(),'{"type":"done"}\n');assert.equal(calls[1].kind,'stream');assert(calls[1].signal);assert.equal(calls[1].owner,'owner');
 await send(undefined,true,{prepare:true});assert.deepEqual(calls[2].value,{prepare:true});assert.equal(auth,4);assert.equal(cors,4);
});
