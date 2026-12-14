import {test} from 'node:test';
import assert from 'node:assert/strict';
import {moduleAt} from './fixtures/module-at.ts';
test('speech route authenticates before dispatch, streams only on opt-in, and preserves JSON/warmup contracts',async()=>{
 const calls:{kind:string;owner:string;value:unknown;signal?:AbortSignal}[]=[];
 const route=moduleAt<typeof import('../app/api/speech/route.ts')>('app/api/speech/route.ts',{
  '@/lib/server/http':{endpoint:async(run:()=>Promise<Response>)=>{try{return await run();}catch{return Response.json({error:'Not signed in'},{status:401});}},owner:async(r:Request)=>{if(r.headers.get('X-Fixture-Owner')!=='owner')throw Error('Not signed in');return 'owner';},body:(r:Request)=>r.json(),json:Response.json},
  '@/lib/server/speech':{speechRequest:async(r:Request,owner:string)=>{
   const value=await r.json();const stream=r.headers.get('Accept')==='application/x-ndjson';
   calls.push({kind:stream?'stream':'json',owner,value,signal:r.signal});
   return stream?new Response('{"type":"done"}\n',{headers:{'Content-Type':'application/x-ndjson'}}):Response.json({ok:true,data:'fixture'});
  }},
 });
 const send=(accept?:string,signed=true,body:unknown={text:'Saved answer.'})=>route.POST(new Request('https://orbit.invalid/api/speech',{method:'POST',headers:{...(signed?{'X-Fixture-Owner':'owner'}:{}),...(accept?{Accept:accept}:{})},body:JSON.stringify(body)}));
 assert.equal((await send('application/x-ndjson',false)).status,401);assert.equal(calls.length,0);
 assert.equal((await (await send()).json() as {ok:boolean}).ok,true);assert.equal(calls[0].kind,'json');
 const stream=await send('application/x-ndjson');assert.match(stream.headers.get('Content-Type')!,/ndjson/);assert.equal(calls[1].kind,'stream');assert.equal(calls[1].owner,'owner');assert(calls[1].signal);
 await send(undefined,true,{prepare:true});assert.equal(calls[2].kind,'json');assert.deepEqual(calls[2].value,{prepare:true});
});
