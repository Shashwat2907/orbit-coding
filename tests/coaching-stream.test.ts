import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readCoachingStream} from '../lib/server/coaching-stream.ts';
import {readCoachingResponse} from '../lib/client/coaching-stream.ts';
const frame=(text:string,finishReason?:string)=>'data: '+JSON.stringify({candidates:[{index:0,content:{parts:[{text}]},finishReason}]})+'\r\n\r\n';
function bytesAtEveryBoundary(text:string){const bytes=new TextEncoder().encode(text);return new Response(new ReadableStream({start(c){for(const byte of bytes)c.enqueue(new Uint8Array([byte]));c.close();}}));}
test('provider SSE handles UTF-8 and CRLF split at every byte, ignoring thoughts, signatures and other candidates',async()=>{
 const hidden='data: '+JSON.stringify({candidates:[{index:1,content:{parts:[{text:'wrong candidate'}]}},{index:0,content:{parts:[{text:'private reasoning',thought:true},{thoughtSignature:'opaque secret'}]}}]})+'\r\n\r\n';
 const parts:string[]=[];assert.equal(await readCoachingStream(bytesAtEveryBoundary(': heartbeat\r\n\r\n'+hidden+frame('Try café 👋. ')+frame('Then trace n = 0.','STOP')),text=>parts.push(text)),'Try café 👋. Then trace n = 0.');assert.deepEqual(parts,['Try café 👋. ','Then trace n = 0.']);
});
test('provider stream exposes first text before completion but refuses interrupted, blocked, malformed and truncated answers',async()=>{
 let c!:ReadableStreamDefaultController<Uint8Array>;const parts:string[]=[];
 const response=new Response(new ReadableStream({start(controller){c=controller;}})),pending=readCoachingStream(response,text=>parts.push(text));
 c.enqueue(new TextEncoder().encode(frame('Start with the invariant.')));await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(parts,['Start with the invariant.']);c.enqueue(new TextEncoder().encode(frame(' Then test the boundary.','STOP')));c.close();assert.equal(await pending,'Start with the invariant. Then test the boundary.');
 for(const body of [frame('Partial'),frame('Partial','MAX_TOKENS'),frame('Unsafe','SAFETY'),'data: {bad private text}\n\n','data: {"promptFeedback":{"blockReason":"SAFETY"}}\n\n'])await assert.rejects(readCoachingStream(new Response(body),()=>{}));
});
const ndjson=(value:unknown)=>JSON.stringify(value)+'\n';
test('client previews arrive while request is open; only a saved final result acknowledges it',async()=>{
 let c!:ReadableStreamDefaultController<Uint8Array>;const progress:string[]=[];let settled=false;
 const response=new Response(new ReadableStream({start(controller){c=controller;}}),{headers:{'Content-Type':'application/x-ndjson'}});
 const pending=readCoachingResponse(response,{onText:text=>progress.push(text)}).then(result=>{settled=true;return result;});
 c.enqueue(new TextEncoder().encode(ndjson({type:'delta',text:'A useful first thought.'})));
 await new Promise(resolve=>setTimeout(resolve,100));assert.deepEqual(progress,['A useful first thought.']);assert.equal(settled,false);
 c.enqueue(new TextEncoder().encode(ndjson({type:'result',data:{revision:2,coachingResult:{replyId:'saved'}}})));c.close();assert.equal((await pending).revision,2);
});
test('client never acknowledges incomplete/error streams or automatically repeats provider requests; old JSON remains compatible',async()=>{
 for(const body of [ndjson({type:'delta',text:'Unconfirmed'}),ndjson({type:'error',error:'Save failed'}),'broken\n'])await assert.rejects(readCoachingResponse(new Response(body,{headers:{'Content-Type':'application/x-ndjson'}})));
 assert.deepEqual(await readCoachingResponse(Response.json({revision:1})),{revision:1});assert.deepEqual(await readCoachingResponse(Response.json({error:'Not signed in'},{status:401})),{error:'Not signed in'});
 const updates:string[]=[];await readCoachingResponse(new Response(ndjson({type:'delta',text:'Not final'})+ndjson({type:'result',data:{revision:2}}),{headers:{'Content-Type':'application/x-ndjson'}}),{onText:text=>updates.push(text)});await new Promise(resolve=>setTimeout(resolve,100));assert.deepEqual(updates,[],'no delayed preview after final acknowledgement');
});
