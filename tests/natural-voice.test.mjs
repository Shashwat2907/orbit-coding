import test from 'node:test';
import assert from 'node:assert/strict';
import {naturalVoice} from '../shared/natural-voice.mjs';
import {preferredVoice} from '../shared/voice-call.mjs';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(){
 const nodes=[];let closed=0;const context={state:'running',destination:{},async resume(){},async close(){closed++;this.state='closed';},async decodeAudioData(){return {duration:.1};},createBufferSource(){const n={started:false,disconnected:false,connect(){},start(){this.started=true;},stop(){},disconnect(){this.disconnected=true;}};nodes.push(n);return n;},createAnalyser(){return {fftSize:512,connect(){},disconnect(){},getFloatTimeDomainData(data){data.fill(.05);}};}};
 return {context,nodes,get closed(){return closed;}};
}
const recording={ok:true,mimeType:'audio/wav',data:'AAAA'};
test('neural audio drives actual playback cues and releases its resources on end',async()=>{
 const f=fixture(),phases=[],levels=[];const player=naturalVoice({request:async()=>recording,makeContext:()=>f.context,fallback:async()=>assert.fail('must not use browser voice')});player.prepareSpeech();const pending=player.speak('Hello',new AbortController().signal,{onPreparing:()=>phases.push('preparing'),onStart:()=>phases.push('speaking'),onLevel:l=>levels.push(l)});await tick();assert.deepEqual(phases,['preparing','speaking']);assert(f.nodes[0].started);await new Promise(r=>setTimeout(r,65));assert(levels.some(l=>l>0));f.nodes[0].onended();await pending;assert(f.nodes[0].disconnected);assert.equal(levels.at(-1),0);player.disposeSpeech();assert.equal(f.closed,1);
});
test('cancelled audio generation cannot play or trigger a device-voice fallback',async()=>{
 let finish,fallbacks=0;const f=fixture(),abort=new AbortController(),player=naturalVoice({request:()=>new Promise(r=>finish=r),makeContext:()=>f.context,fallback:async()=>fallbacks++});player.prepareSpeech();const pending=player.speak('Hello',abort.signal);abort.abort();finish(recording);await pending;assert.equal(f.nodes.length,0);assert.equal(fallbacks,0);player.disposeSpeech();
});
test('interrupting playback stops its source before the next microphone turn',async()=>{
 const f=fixture(),abort=new AbortController(),player=naturalVoice({request:async()=>recording,makeContext:()=>f.context});player.prepareSpeech();const pending=player.speak('Hello',abort.signal);await tick();abort.abort();await pending;assert(f.nodes[0].disconnected);assert.equal(f.nodes[0].onended,null);player.disposeSpeech();
});
test('quota failures visibly use the device voice once without retrying generation',async()=>{
 let requested=0,fallbacks=0,notice='';const player=naturalVoice({request:async()=>{requested++;throw new Error('Quota exhausted.');},onNotice:n=>notice=n,fallback:async text=>{fallbacks++;assert.equal(text,'Saved answer.');}});await player.speak('Saved answer.',new AbortController().signal);assert.equal(requested,1);assert.equal(fallbacks,1);assert.match(notice,/Quota.*device/);
});
test('fallback prioritizes natural/enhanced English over the first basic voice',()=>{
 const voices=[{name:'Compact',lang:'en-IN',localService:true},{name:'Hindi Natural',lang:'hi-IN'},{name:'English Enhanced',lang:'en-GB',localService:true}];assert.equal(preferredVoice(voices).name,'English Enhanced');assert.equal(preferredVoice([]),null);
});
test('call setup warms model discovery without generating or playing a reply',async()=>{const f=fixture();let warms=0,requests=0,finish,signal;const player=naturalVoice({request:async()=>{requests++;return recording;},warmup:async s=>{warms++;signal=s;await new Promise(r=>finish=r);},makeContext:()=>f.context});player.prepareSpeech();player.prepareSpeech();await tick();assert.equal(warms,1);assert.equal(requests,0);assert.equal(f.nodes.length,0);player.disposeSpeech();assert(signal.aborted);finish();await tick();assert.equal(f.nodes.length,0);});
test('an immediately ended call cannot launch its deferred warmup',async()=>{const f=fixture();let warms=0;const player=naturalVoice({request:async()=>recording,warmup:async()=>{warms++;},makeContext:()=>f.context});player.prepareSpeech();player.disposeSpeech();await tick();assert.equal(warms,0);});
