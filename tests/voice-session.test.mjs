import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {voiceEndpoint} from '../shared/voice-endpoint.mjs';
import {readFile} from 'node:fs/promises';
const source=(await readFile(new URL('../shared/voice-session.mjs',import.meta.url),'utf8')).replace(/^import .*;\n/,'').replace('export function voiceSession','function voiceSession');
function fixture(overrides={}) {
 const states=[],texts=[],errors=[];
 const scope=vm.createContext({navigator:{},voiceEndpoint,setInterval,clearInterval,cancelAnimationFrame(){},clearTimeout,setTimeout,Blob,...overrides});
 vm.runInContext(source,scope);
 const make=vm.runInContext('voiceSession',scope);
 const voice=make({onState:(p,level)=>states.push(level?{phase:p,level}:p),onTranscript:(final,interim)=>texts.push([final,interim]),onError:e=>errors.push(e),transcribe:overrides.transcribe,onTurnEnd:overrides.onTurnEnd});
 return {voice,states,texts,errors};
}
test('dictation separates interim/final words and ignores events after leaving voice mode',async()=>{
 let recognizer;
 class Speech {constructor(){recognizer=this;}start(){this.onstart();}stop(){this.onend();}abort(){}}
 const f=fixture({SpeechRecognition:Speech});await f.voice.start();
 recognizer.onresult({resultIndex:0,results:[Object.assign([{transcript:'current draft'}],{isFinal:false})]});
 recognizer.onresult({resultIndex:0,results:[Object.assign([{transcript:'final words'}],{isFinal:true})]});
 assert.deepEqual(f.texts,[['','current draft'],['final words','']]);
 f.voice.dispose();recognizer.onresult({resultIndex:0,results:[Object.assign([{transcript:'late words'}],{isFinal:true})]});assert.equal(f.texts.length,2);
});
test('native dictation errors offer recorded fallback instead of silent failure',async()=>{
 let recognizer;
 class Speech {constructor(){recognizer=this;}start(){}stop(){}abort(){}}
 const f=fixture({SpeechRecognition:Speech});await f.voice.start();recognizer.onerror({error:'network'});
 assert.match(f.errors[0],/Record voice/);assert.equal(f.states.at(-1),'error');
});
test('a disposed recorded turn releases microphone and cannot add a late transcription',async()=>{
 let recorder,finish,stopped=0,requests=0;
 class Recorder {static isTypeSupported(){return true;}constructor(){recorder=this;this.state='inactive';}start(){this.state='recording';}stop(){this.state='inactive';this.done=this.onstop();}}
 class Reader {readAsDataURL(){this.result='data:audio/webm;base64,'+'a'.repeat(120);this.onload();}}
 const f=fixture({MediaRecorder:Recorder,FileReader:Reader,navigator:{mediaDevices:{async getUserMedia(){return {getTracks:()=>[{stop(){stopped++;}}]};}}},transcribe:()=>{requests++;return new Promise(resolve=>{finish=resolve;});}});
 await f.voice.start(true);recorder.ondataavailable({data:new Blob(['fixture audio'])});f.voice.stop();await new Promise(resolve=>setImmediate(resolve));assert.equal(requests,1);assert.equal(stopped,1);
 f.voice.dispose();finish({ok:true,text:'Late transcription'});await recorder.done;assert.equal(f.texts.length,0);assert.equal(stopped,1);
});
test('a natural pause completes a native turn once and partial speech postpones it',async()=>{
 let recognizer,nextTimer,turns=0,clears=0;
 class Speech {constructor(){recognizer=this;}start(){this.onstart();}stop(){this.onend();}abort(){}}
 const scope=vm.createContext({navigator:{},voiceEndpoint,setInterval,clearInterval,cancelAnimationFrame(){},clearTimeout(){clears++;nextTimer=null;},setTimeout(fn){nextTimer=fn;return 1;},SpeechRecognition:Speech});vm.runInContext(source,scope);
 const voice=vm.runInContext('voiceSession',scope)({onTurnEnd(){turns++;}});await voice.start();
 recognizer.onresult({resultIndex:0,results:[Object.assign([{transcript:'finished sentence'}],{isFinal:true})]});assert(nextTimer);
 recognizer.onresult({resultIndex:0,results:[Object.assign([{transcript:'continuing'}],{isFinal:false})]});assert.equal(nextTimer,null);
 recognizer.onresult({resultIndex:0,results:[Object.assign([{transcript:'complete'}],{isFinal:true})]});nextTimer();recognizer.onend();assert.equal(turns,1);assert(clears>0);voice.dispose();
});
test('recorded calls resume suspended audio, show measured levels and send once after speech then silence',async()=>{
 let recorder,frame,now=0,loud=false,resumes=0,released=0,turns=0,requests=0;
 class Audio {async resume(){resumes++;}createAnalyser(){return {fftSize:512,getByteTimeDomainData(values){values.fill(loud?142:128);}};}createMediaStreamSource(){return {connect(){}};}async close(){}}
 class Recorder {static isTypeSupported(){return true;}constructor(){recorder=this;this.state='inactive';}start(){this.state='recording';}stop(){this.state='inactive';this.done=this.onstop();}}
 class Reader {readAsDataURL(){this.result='data:audio/webm;base64,'+'a'.repeat(120);this.onload();}}
 const f=fixture({AudioContext:Audio,MediaRecorder:Recorder,FileReader:Reader,Date:{now:()=>now},setInterval(fn){frame=fn;return 1;},clearInterval(){},navigator:{mediaDevices:{async getUserMedia(){return {getTracks:()=>[{stop(){released++;}}]};}}},onTurnEnd(){turns++;},transcribe:async()=>{requests++;return {ok:true,text:'give me a hint'};}});
 await f.voice.start(true);assert.equal(resumes,1);recorder.ondataavailable({data:new Blob(['test audio'])});
 for(let i=0;i<15;i++){now+=20;frame();}loud=true;for(let i=0;i<20;i++){now+=20;frame();}
 assert(f.states.some(s=>s.phase==='listening'&&s.level>0));loud=false;
 for(let i=0;i<70&&recorder.state==='recording';i++){now+=20;frame();}
 await recorder.done;assert.equal(requests,1);assert.equal(turns,1);assert.equal(released,1);assert.deepEqual(f.texts,[['give me a hint','']]);f.voice.dispose();
});
test('quiet speech below the previous threshold still completes after a natural pause',async()=>{
 let recorder,frame,now=0,loud=false,requests=0;
 class Audio {async resume(){}createAnalyser(){return {fftSize:512,getFloatTimeDomainData(values){values.fill(loud?.004:0);}};}createMediaStreamSource(){return {connect(){}};}async close(){}}
 class Recorder {static isTypeSupported(){return true;}constructor(){recorder=this;this.state='inactive';}start(){this.state='recording';}stop(){this.state='inactive';this.done=this.onstop();}}
 class Reader {readAsDataURL(){this.result='data:audio/webm;base64,'+'a'.repeat(120);this.onload();}}
 const f=fixture({AudioContext:Audio,MediaRecorder:Recorder,FileReader:Reader,Date:{now:()=>now},setInterval(fn){frame=fn;return 1;},clearInterval(){},navigator:{mediaDevices:{async getUserMedia(){return {getTracks:()=>[{stop(){}}]};}}},onTurnEnd(){},transcribe:async()=>{requests++;return {ok:true,text:'quiet question'};}});
 await f.voice.start(true);recorder.ondataavailable({data:new Blob(['quiet speech'])});for(let i=0;i<15;i++){now+=20;frame();}loud=true;
 for(let i=0;i<15;i++){now+=20;frame();}loud=false;
 for(let i=0;i<70&&recorder.state==='recording';i++){now+=20;frame();}
 await recorder.done;assert.equal(requests,1);assert.deepEqual(f.texts,[['quiet question','']]);f.voice.dispose();
});
test('native captions can fail without cancelling recording, and explicit stop still transcribes a quiet turn',async()=>{
 let recorder,recognizer,stops=0,requests=0;
 class Speech {constructor(){recognizer=this;}start(){}abort(){}}
 class Recorder {static isTypeSupported(){return true;}constructor(){recorder=this;this.state='inactive';}start(){this.state='recording';}stop(){this.state='inactive';this.done=this.onstop();}}
 class Reader {readAsDataURL(){this.result='data:audio/webm;base64,'+'a'.repeat(120);this.onload();}}
 const f=fixture({SpeechRecognition:Speech,MediaRecorder:Recorder,FileReader:Reader,navigator:{mediaDevices:{async getUserMedia(){return {getTracks:()=>[{stop(){stops++;}}]};}}},transcribe:async()=>{requests++;return {ok:true,text:'final transcript'};}});
 await f.voice.start(true);recognizer.onresult({resultIndex:0,results:[Object.assign([{transcript:'live words'}],{isFinal:false})]});assert.deepEqual(f.texts,[['','live words']]);recognizer.onerror({error:'network'});assert.equal(recorder.state,'recording');assert.equal(f.errors.length,0);
 recorder.ondataavailable({data:new Blob(['recorded words'])});f.voice.stop();await recorder.done;assert.equal(requests,1);assert.equal(stops,1);assert.deepEqual(f.texts.at(-1),['final transcript','']);f.voice.dispose();
});
test('a second stop before the asynchronous recorder end cannot send an empty turn',async()=>{
 let recorder,turns=0,finish;
 class Recorder {static isTypeSupported(){return true;}constructor(){recorder=this;this.state='inactive';}start(){this.state='recording';}stop(){this.state='inactive';}}
 class Reader {readAsDataURL(){this.result='data:audio/webm;base64,'+'a'.repeat(120);this.onload();}}
 const f=fixture({MediaRecorder:Recorder,FileReader:Reader,navigator:{mediaDevices:{async getUserMedia(){return {getTracks:()=>[{stop(){}}]};}}},onTurnEnd(){turns++;},transcribe:()=>new Promise(resolve=>finish=resolve)});
 await f.voice.start(true);recorder.ondataavailable({data:new Blob(['speech'])});f.voice.stop();f.voice.stop();assert.equal(turns,0);assert.equal(f.states.at(-1),'transcribing');
 const stopped=recorder.onstop();await new Promise(resolve=>setImmediate(resolve));assert.equal(turns,0);finish({ok:true,text:'actual words'});await stopped;assert.equal(turns,1);assert.deepEqual(f.texts,[['actual words','']]);f.voice.dispose();
});
test('native caption finals cannot end a recorded turn while the audio meter hears continued speech',async()=>{
 let frame,now=0,loud=false;const timers=[],recognizers=[],recorders=[];
 class Speech {constructor(){recognizers.push(this);}start(){}abort(){}}
 class Audio {state='running';async resume(){}createAnalyser(){return {fftSize:512,getFloatTimeDomainData(v){v.fill(loud?.02:0);}};}createMediaStreamSource(){return {connect(){}};}async close(){}}
 class Recorder {static isTypeSupported(){return true;}constructor(){recorders.push(this);this.state='inactive';}start(){this.state='recording';}stop(){this.state='inactive';this.onstop();}}
 const f=fixture({AudioContext:Audio,SpeechRecognition:Speech,MediaRecorder:Recorder,Date:{now:()=>now},setTimeout(fn,delay){timers.push(delay);return 1;},clearTimeout(){},setInterval(fn){frame=fn;return 1;},clearInterval(){},navigator:{mediaDevices:{async getUserMedia(){return {getTracks:()=>[{stop(){}}]};}}},onTurnEnd(){}});
 await f.voice.start(true);const recognizer=recognizers[0],recorder=recorders[0];for(let i=0;i<8;i++){now+=40;frame();}loud=true;
 recognizer.onresult({resultIndex:0,results:[Object.assign([{transcript:'sentence continues'}],{isFinal:true})]});
 for(let i=0;i<45;i++){now+=40;frame();}
 assert.equal(recorder.state,'recording');assert.deepEqual(timers,[20000]);f.voice.dispose();const count=f.states.length;frame();assert.equal(f.states.length,count);
});
