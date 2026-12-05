import test from 'node:test';
import assert from 'node:assert/strict';
import {playPCM,speechChunks} from '../shared/pcm-voice.mjs';
import {naturalVoice,requestSpeech} from '../shared/natural-voice.mjs';
import {voiceCall} from '../shared/voice-call.mjs';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const chunk={type:'audio',sampleRate:24000,format:'s16le',data:btoa(String.fromCharCode(0,0,255,127,0,128,0,0))};
function fixture(){
 const nodes=[],buffers=[],analysers=[];const context={state:'running',currentTime:1,destination:{},async resume(){},async close(){this.state='closed';},createBuffer(_channels,length,rate){const data=new Float32Array(length),b={duration:length/rate,getChannelData:()=>data};buffers.push(b);return b;},createBufferSource(){const n={connect(){},start(at){this.at=at;},stop(){this.stopped=true;},disconnect(){this.disconnected=true;}};nodes.push(n);return n;},createAnalyser(){const a={fftSize:512,connect(){},disconnect(){this.disconnected=true;},getFloatTimeDomainData(data){data.fill(.05);}};analysers.push(a);return a;}};return {nodes,buffers,analysers,context};
}
async function* pieces(...values){yield* values;}
test('PCM begins before synthesis ends, keeps sample order and waits for scheduled audio to drain',async()=>{
 const f=fixture(),phases=[],levels=[];let finishInput,complete=false;const inputGate=new Promise(resolve=>finishInput=resolve);
 const pending=playPCM(f.context,(async function*(){yield chunk;await inputGate;yield chunk;})(),new AbortController().signal,{onStart:()=>phases.push('speaking'),onLevel:l=>levels.push(l)}).then(()=>complete=true);
 await tick();assert.equal(f.nodes.length,1);assert.equal(complete,false);assert.deepEqual([...f.buffers[0].getChannelData(0)],[0,32767/32768,-1,0]);
 await new Promise(resolve=>setTimeout(resolve,65));assert.deepEqual(phases,['speaking']);assert(levels.some(l=>l>0));finishInput();await tick();assert.equal(f.nodes.length,2);assert.equal(f.nodes[1].at,f.nodes[0].at+f.buffers[0].duration);assert.equal(complete,false);
 f.nodes[0].onended();assert.equal(complete,false);f.nodes[1].onended();await pending;assert(f.nodes.every(n=>n.disconnected));assert(f.analysers[0].disconnected);assert.equal(levels.at(-1),0);
});
test('cancelSpeech stops queued samples and closes a pending stream without a fallback or late cue',async()=>{
 const f=fixture();let cancelled=0,fallbacks=0,starts=0;
 const player=naturalVoice({makeContext:()=>f.context,request:async(_payload,signal)=>({ok:true,audioStream:speechChunks(new Response(new ReadableStream({start(c){c.enqueue(new TextEncoder().encode(JSON.stringify(chunk)+'\n'));},cancel(){cancelled++;}})),signal)}),fallback:async()=>fallbacks++});player.prepareSpeech();
 const pending=player.speak('Saved answer.',new AbortController().signal,{onStart:()=>starts++});await tick();assert.equal(f.nodes.length,1);player.cancelSpeech();await pending;await new Promise(resolve=>setTimeout(resolve,65));assert.equal(starts,0);assert.equal(fallbacks,0);assert.equal(cancelled,1);assert(f.nodes[0].stopped&&f.nodes[0].disconnected);player.disposeSpeech();
});
test('a broken stream after playback begins pauses without replaying the answer through device voice',async()=>{
 const f=fixture();let rejectStream,fallbacks=0;const gate=new Promise((_resolve,reject)=>rejectStream=reject),player=naturalVoice({makeContext:()=>f.context,request:async()=>({ok:true,audioStream:(async function*(){yield chunk;await gate;})()}),fallback:async()=>fallbacks++});
 const pending=player.speak('Saved answer.',new AbortController().signal);await tick();rejectStream(new Error('Connection dropped'));await assert.rejects(pending,/interrupted/);assert.equal(fallbacks,0);assert(f.nodes[0].stopped);player.disposeSpeech();
});
test('a quota error before any audio uses device voice exactly once without another synthesis request',async()=>{
 const f=fixture();let fallbacks=0,requests=0;const player=naturalVoice({makeContext:()=>f.context,request:async()=>{requests++;return {ok:true,audioStream:(async function*(){throw new Error('Quota exhausted.');})()};},fallback:async()=>fallbacks++});await player.speak('Saved answer.',new AbortController().signal);assert.equal(requests,1);assert.equal(fallbacks,1);assert.equal(f.nodes.length,0);player.disposeSpeech();
});
test('stream readers handle byte boundaries and refuse malformed, oversized or missing completion events',async()=>{
 const bytes=new TextEncoder().encode(JSON.stringify(chunk)+'\n{"type":"done"}\n'),r=new Response(new ReadableStream({start(c){for(const b of bytes)c.enqueue(Uint8Array.of(b));c.close();}}));const seen=[];for await(const value of speechChunks(r))seen.push(value);assert.deepEqual(seen,[chunk]);
 for(const input of [JSON.stringify(chunk)+'\n','broken\n','{"type":"done"}\n{"type":"audio"}\n'])await assert.rejects(async()=>{for await(const _ of speechChunks(new Response(input)))void _;});
 const f=fixture();for(const bad of [{...chunk,sampleRate:48000},{...chunk,data:'AA=='},{...chunk,data:'bad'}])await assert.rejects(playPCM(f.context,pieces(bad),new AbortController().signal));assert.equal(f.nodes.length,0);
});
test('the call stays out of listening until both provider completion and scheduled audio end',async()=>{
 const f=fixture(),sessions=[],states=[];const player=naturalVoice({makeContext:()=>f.context,request:async()=>({ok:true,audioStream:pieces(chunk)})}),call=voiceCall({...player,respond:async()=> 'Saved answer.',transcribe:async()=>({ok:true,text:'question'}),onState:s=>states.push(s),makeSession(options){const session={async start(){options.onState('listening');},dispose(){},stop(){options.onTranscript('question','');options.onTurnEnd();}};sessions.push(session);return session;}});
 await call.start();sessions[0].stop();await tick();await new Promise(resolve=>setTimeout(resolve,55));assert.equal(states.at(-1),'speaking');assert.equal(sessions.length,1);f.nodes[0].onended();await tick();assert.equal(states.at(-1),'listening');assert.equal(sessions.length,2);call.end();
});
test('website speech opts into streaming while prepare and legacy JSON still work',async()=>{
 const original=globalThis.fetch,requests=[];
 globalThis.fetch=async(_url,request)=>{requests.push(request);return JSON.parse(request.body).prepare?Response.json({ok:true,ready:true}):new Response(JSON.stringify(chunk)+'\n{"type":"done"}\n',{headers:{'Content-Type':'application/x-ndjson'}});};
 try{assert.equal((await requestSpeech({prepare:true})).ready,true);const result=await requestSpeech({text:'Saved answer.'});const values=[];for await(const value of result.audioStream)values.push(value);assert.deepEqual(values,[chunk]);assert.equal(requests[0].headers.Accept,undefined);assert.equal(requests[1].headers.Accept,'application/x-ndjson');}finally{globalThis.fetch=original;}
});
