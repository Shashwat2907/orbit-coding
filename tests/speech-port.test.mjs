import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {speechPortName,speechSender,serveSpeechPort,requestPortSpeech} from '../shared/speech-port.mjs';
import {hostedWorkspace} from '../extension/workspace-origin.js';
import {naturalVoice} from '../shared/natural-voice.mjs';
const turn=()=>new Promise(resolve=>setImmediate(resolve));
function listeners(){const handlers=new Set();return {addListener:fn=>handlers.add(fn),removeListener:fn=>handlers.delete(fn),emit:value=>{for(const fn of [...handlers])fn(value);},size:()=>handlers.size};}
function ports(){
 const sent=[],a={name:speechPortName,onMessage:listeners(),onDisconnect:listeners()},b={name:speechPortName,onMessage:listeners(),onDisconnect:listeners()};let closed=false;
 for(const [from,to] of [[a,b],[b,a]]){from.postMessage=value=>{if(closed)throw Error('Closed');sent.push({from:from===a?'client':'worker',value:structuredClone(value)});queueMicrotask(()=>{if(!closed)to.onMessage.emit(structuredClone(value));});};from.disconnect=()=>{if(closed)return;closed=true;queueMicrotask(()=>{a.onDisconnect.emit();b.onDisconnect.emit();});};}
 return {client:a,worker:b,sent,runtime:{connect:()=>a}};
}
const chunk=(size=4)=>({type:'audio',data:Buffer.alloc(size,1).toString('base64'),sampleRate:24000,format:'s16le'});
function response(values){return new Response(values.map(v=>JSON.stringify(v)+'\n').join(''),{headers:{'Content-Type':'application/x-ndjson'}});}
function stream(){let push,cancelled=false;const body=new ReadableStream({start(c){push=v=>c.enqueue(new TextEncoder().encode(JSON.stringify(v)+'\n'));},cancel(){cancelled=true;}});return {response:new Response(body,{headers:{'Content-Type':'application/x-ndjson'}}),push,cancelled:()=>cancelled};}
function fixture(open,options={}){const p=ports();let active=0;serveSpeechPort(p.worker,{open,begin:()=>active++,end:()=>active--,...options});return {...p,active:()=>active,request:signal=>requestPortSpeech(p.runtime,{text:'Saved answer.'},signal)};}
test('streaming sends first audio before completion and uses pull credit instead of flooding the guide',async()=>{
 const source=stream(),f=fixture(async()=>source.response),result=await f.request();assert.equal(f.active(),1);
 source.push(chunk());source.push(chunk(8));await turn();assert.equal(f.sent.filter(m=>m.value.type==='audio').length,0);
 const first=await result.audioStream.next();assert.equal(first.value.data,chunk().data);await turn();assert.equal(f.sent.filter(m=>m.value.type==='audio').length,1);
 assert.equal((await result.audioStream.next()).value.data,chunk(8).data);
 const end=result.audioStream.next();
 await result.audioStream.return();await end;await turn();assert.equal(f.active(),0);assert(source.cancelled());
 assert.equal(f.client.onMessage.size(),0);assert.equal(f.worker.onMessage.size(),0);
});
test('chunk boundaries remain even signed PCM samples and one provider response produces exactly one terminal result',async()=>{
 const f=fixture(async()=>response([chunk(100002),{type:'done'}])),result=await f.request(),parts=[];
 for await(const part of result.audioStream)parts.push(part);
 assert(parts.length>1);assert(parts.every(p=>p.data.length<=64000&&Buffer.from(p.data,'base64').length%2===0));
 assert.deepEqual(Buffer.concat(parts.map(p=>Buffer.from(p.data,'base64'))),Buffer.alloc(100002,1));assert.equal(f.active(),0);
 assert.equal(f.sent.filter(m=>m.value.type==='done').length,1);
});
test('older selected voices keep their single JSON/WAV response without another synthesis',async()=>{
 let calls=0;const f=fixture(async()=>{calls++;return Response.json({ok:true,mimeType:'audio/wav',data:'UklGRg==',model:'private metadata'});});
 assert.deepEqual(await f.request(),{ok:true,mimeType:'audio/wav',data:'UklGRg=='});await turn();assert.equal(calls,1);assert.equal(f.active(),0);assert(!JSON.stringify(f.sent).includes('private metadata'));
});
test('aborting before headers and midway through audio cancels the same request and releases worker activity',async()=>{
 let seenSignal;const before=fixture(async(_,signal)=>{seenSignal=signal;await new Promise(resolve=>signal.addEventListener('abort',resolve,{once:true}));throw Error('cancelled');});
 const controller=new AbortController(),pending=before.request(controller.signal);await turn();controller.abort();await assert.rejects(pending,{name:'AbortError'});await turn();assert(seenSignal.aborted);assert.equal(before.active(),0);
 const source=stream(),middle=fixture(async()=>source.response),abort=new AbortController(),result=await middle.request(abort.signal);source.push(chunk());await result.audioStream.next();
 const next=result.audioStream.next();abort.abort();await assert.rejects(next,{name:'AbortError'});await turn();assert(source.cancelled());assert.equal(middle.active(),0);assert.equal(middle.sent.filter(m=>m.value.type==='start').length,1);
});
test('disconnects and missing terminal frames reject rather than silently completing a partial reply',async()=>{
 const source=stream(),f=fixture(async()=>source.response),result=await f.request();const pending=result.audioStream.next();f.worker.disconnect();await assert.rejects(pending,/interrupted/);await turn();assert.equal(f.active(),0);assert(source.cancelled());
 const partial=fixture(async()=>response([chunk()])),r=await partial.request();await r.audioStream.next();await assert.rejects(r.audioStream.next(),/saved in text/);assert.equal(partial.active(),0);
});
test('invalid metadata, extra start fields and oversized text fail before forwarding untrusted data',async()=>{
 for(const bad of [{...chunk(),sampleRate:48000},{...chunk(),data:'!bad'},chunk(3)]){
  const f=fixture(async()=>response([bad,{type:'done'}])),r=await f.request();await assert.rejects(r.audioStream.next());assert.equal(f.sent.filter(m=>m.value.type==='audio').length,0);assert.equal(f.active(),0);
 }
 for(const value of [{type:'start',text:'x'.repeat(4001)},{type:'start',text:'Hi',url:'https://evil.invalid'}]){
  const p=ports();let calls=0;serveSpeechPort(p.worker,{open:async()=>{calls++;return response([]);}});p.client.postMessage(value);await turn();assert.equal(calls,0);assert(p.sent.some(m=>m.value.type==='error'));p.client.disconnect();
 }
});
test('bounded request timeout aborts a stalled provider and heartbeat only lasts for this active request',async()=>{
 let stopped;const f=fixture(async(_,signal)=>{await new Promise(resolve=>signal.addEventListener('abort',resolve,{once:true}));stopped=true;throw Error('request token must never appear');},{timeout:60,heartbeat:5});
 await assert.rejects(f.request(),/interrupted/);await turn();assert(stopped);assert(f.sent.some(m=>m.value.type==='ping'));assert(f.sent.some(m=>m.value.type==='pong'));
 const count=f.sent.length;await new Promise(resolve=>setTimeout(resolve,15));assert.equal(f.sent.length,count);assert.equal(f.active(),0);assert(!JSON.stringify(f.sent).includes('token must'));
});
test('only this extension in top-frame HTTPS coding pages can open the voice port',()=>{
 const sender={id:'orbit',frameId:0,url:'https://leetcode.com/problems/test/',tab:{url:'https://leetcode.com/problems/test/'}};
 assert(speechSender(sender,'orbit'));assert(speechSender({...sender,url:'https://codeforces.com/problemset/problem/1/A',tab:{url:'https://codeforces.com/'}},'orbit'));
 for(const change of [{id:'other'},{frameId:1},{url:'http://leetcode.com/'},{url:'https://leetcode.com.evil.invalid/'},{url:'https://leetcode.com:444/'},{tab:{url:'https://codeforces.com/'}},{url:undefined}])assert.equal(speechSender({...sender,...change},'orbit'),false);
});
test('actual worker keeps tokens private, validates sender, and does not hold the capture queue while voice streams',async()=>{
 let onConnect,onMessage,requests=0,options;const state={workspaceTarget:'hosted',pairedOrigin:'https://orbit.example',ownerId:'owner',directToken:'private-fixture-token',directExpiresAt:Date.now()+60000,queue:[]},source=stream();
 const chrome={runtime:{id:'orbit',getManifest:()=>({homepage_url:'https://orbit.example/'}),onMessage:{addListener:fn=>{onMessage=fn;}},onConnect:{addListener:fn=>{onConnect=fn;}}},storage:{local:{get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(k=>[k,state[k]])),set:async value=>Object.assign(state,value)}},tabs:{query:async()=>[],onUpdated:{addListener(){}}},alarms:{create(){},onAlarm:{addListener(){}}}};
 const context=vm.createContext({chrome,hostedWorkspace,speechPortName,speechSender,serveSpeechPort,crypto,URL,Response,AbortController,AbortSignal,TextEncoder,Date,setTimeout,clearTimeout,fetch:async(url,opts)=>{requests++;assert.equal(url,'https://orbit.example/api/extension/device/speech');options=opts;return source.response;}});
 vm.runInContext((await readFile(new URL('../extension/background.js',import.meta.url),'utf8')).replace(/^import .*$/gm,'').replace('export function developmentIdle','function developmentIdle'),context);
 const forged=ports();forged.worker.sender={id:'orbit',frameId:1,url:'https://leetcode.com/',tab:{url:'https://leetcode.com/'}};onConnect(forged.worker);await turn();assert.equal(requests,0);
 const p=ports();p.worker.sender={id:'orbit',frameId:0,url:'https://leetcode.com/',tab:{url:'https://leetcode.com/'}};onConnect(p.worker);
 const result=await requestPortSpeech(p.runtime,{text:'Hello.'});assert.equal(vm.runInContext('developmentIdle()',context),false);assert.equal(options.credentials,'omit');assert.equal(options.headers.Accept,'application/x-ndjson');assert.equal(options.headers.Authorization,'Bearer private-fixture-token');assert.deepEqual(JSON.parse(options.body),{text:'Hello.'});
 const settings=await new Promise(resolve=>onMessage({type:'capture-settings'},{tab:{url:'https://leetcode.com/'}},resolve));assert.equal(settings.directReady,true);
 await result.audioStream.return();await turn();assert.equal(vm.runInContext('developmentIdle()',context),true);assert.equal(requests,1);assert(!JSON.stringify(p.sent).includes('private-fixture-token'));
});
test('guide playback starts while provider completion is pending and interruption never restarts device speech',async()=>{
 const source=stream(),f=fixture(async()=>source.response),nodes=[];let fallbacks=0;
 const context={state:'running',currentTime:1,destination:{},async resume(){},async close(){},createAnalyser(){return {fftSize:512,connect(){},disconnect(){},getFloatTimeDomainData(data){data.fill(.05);}};},createBuffer(_,length,rate){return {duration:length/rate,getChannelData:()=>new Float32Array(length)};},createBufferSource(){const node={connect(){},disconnect(){},start(){},stop(){this.stopped=true;}};nodes.push(node);return node;}};
 const player=naturalVoice({makeContext:()=>context,request:(input,signal)=>requestPortSpeech(f.runtime,input,signal),fallback:async()=>fallbacks++});
 player.prepareSpeech();const pending=player.speak('Saved answer.',new AbortController().signal);await turn();source.push(chunk());await turn();assert.equal(nodes.length,1);assert.equal(f.active(),1);
 player.cancelSpeech();await pending;await turn();assert(nodes[0].stopped);assert(source.cancelled());assert.equal(f.active(),0);assert.equal(fallbacks,0);player.disposeSpeech();
});
test('a refused device speech request uses device voice once and never sends another synthesis',async()=>{
 let requests=0,fallbacks=0;const f=fixture(async()=>{requests++;return new Response(null,{status:429});});
 const player=naturalVoice({request:(input,signal)=>requestPortSpeech(f.runtime,input,signal),fallback:async()=>fallbacks++});
 await player.speak('Saved answer.',new AbortController().signal);assert.equal(requests,1);assert.equal(fallbacks,1);assert.equal(f.active(),0);player.disposeSpeech();
});
