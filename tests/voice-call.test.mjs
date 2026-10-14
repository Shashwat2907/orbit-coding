import test from 'node:test';
import assert from 'node:assert/strict';
import {voiceCall,browserSpeak} from '../shared/voice-call.mjs';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function fixture({respond=async q=>'Answer '+q,speak=async()=>{}}={}){
 const sessions=[],states=[],errors=[],transcripts=[];let cancels=0;
 const call=voiceCall({respond,speak,cancelSpeech(){cancels++;},transcribe:async()=>({ok:true,text:'fixture'}),onState:p=>states.push(p),onError:e=>errors.push(e),onTranscript:t=>transcripts.push(t),makeSession(options){const session={options,disposed:false,async start(){options.onState('listening',.5);},stop(){options.onTurnEnd();},dispose(){this.disposed=true;}};sessions.push(session);return session;}});
 return {call,sessions,states,errors,transcripts,get cancels(){return cancels;}};
}
test('a final turn automatically sends once, speaks, then resumes listening without echo',async()=>{
 let finishSpeech,requests=0;const f=fixture({respond:async q=>{requests++;assert.equal(q,'first question');return 'First answer';},speak:(_text,_signal,{onStart})=>{onStart();return new Promise(resolve=>finishSpeech=resolve);}});
 await f.call.start();const session=f.sessions[0];session.options.onTranscript('first question','');session.options.onTurnEnd();session.options.onTurnEnd();await tick();assert.equal(requests,1);assert.equal(f.states.at(-1),'speaking');assert(session.disposed);assert.equal(f.sessions.length,1);
 // Late recognition callbacks from the previous turn must not become a question.
 session.options.onTranscript('the assistant voice','');finishSpeech();await tick();assert.equal(f.sessions.length,2);assert.equal(f.states.at(-1),'listening');assert.doesNotMatch(f.transcripts.at(-1),/assistant voice/);f.call.end();
});
test('hanging up during a backend request prevents speech and microphone restart',async()=>{
 let finish,spoken=0;const f=fixture({respond:()=>new Promise(resolve=>finish=resolve),speak:async()=>spoken++});await f.call.start();f.sessions[0].options.onTranscript('question','');f.sessions[0].stop();f.call.end();finish('late answer');await tick();assert.equal(spoken,0);assert.equal(f.sessions.length,1);assert.equal(f.states.at(-1),'idle');
});
test('provider failure preserves transcript and pauses instead of repeating requests',async()=>{
 const f=fixture({respond:async()=>{throw new Error('quota exhausted');}});await f.call.start();f.sessions[0].options.onTranscript('saved question','');f.sessions[0].stop();await tick();assert.equal(f.states.at(-1),'paused');assert.match(f.errors[0],/quota/);assert.equal(f.sessions.length,1);assert(f.transcripts.includes('saved question'));f.call.dispose();
});
test('interrupt cancels playback and ignores an older completion',async()=>{
 let speechDone;const f=fixture({speak:()=>new Promise(resolve=>speechDone=resolve)});await f.call.start();f.sessions[0].options.onTranscript('question','');f.sessions[0].stop();await tick();await f.call.interrupt();assert.equal(f.sessions.length,2);speechDone();await tick();assert.equal(f.sessions.length,2);assert(f.cancels>=2);f.call.dispose();
});
test('empty turns do not spend quota or restart an endless microphone loop',async()=>{
 let requests=0;const f=fixture({respond:async()=>{requests++;return 'answer';}});await f.call.start();f.sessions[0].stop();await tick();assert.equal(requests,0);assert.equal(f.states.at(-1),'paused');assert.match(f.errors[0],/No words/);f.call.dispose();
});
test('a separately confirmed response can resume a paused call without resubmitting it',async()=>{
 let requests=0,spoken=[];const f=fixture({respond:async()=>{requests++;throw new Error('Confirm a full solution');},speak:async text=>spoken.push(text)});await f.call.start();f.sessions[0].options.onTranscript('full solution','');f.sessions[0].stop();await tick();assert.equal(f.states.at(-1),'paused');await f.call.reply('confirmed answer');assert.equal(requests,1);assert.deepEqual(spoken,['confirmed answer']);assert.equal(f.states.at(-1),'listening');f.call.end();
});
test('playback cues follow native start/word events and cancellation releases the utterance',async()=>{
 const oldSpeech=globalThis.speechSynthesis,oldUtterance=globalThis.SpeechSynthesisUtterance;let utterance,starts=0,words=0,cancels=0;
 globalThis.SpeechSynthesisUtterance=class {constructor(text){this.text=text;}};
 globalThis.speechSynthesis={getVoices:()=>[{localService:true,lang:'en-IN'}],resume(){},speak(value){utterance=value;},cancel(){cancels++;}};
 try {const abort=new AbortController(),pending=browserSpeak('Read this hint.',abort.signal,{onStart(){starts++;},onBoundary(){words++;}});assert.equal(starts,0);utterance.onstart();utterance.onboundary();assert.equal(starts,1);assert.equal(words,1);abort.abort();await pending;assert.equal(cancels,1);assert.equal(utterance.onboundary,null);assert.equal(utterance.onend,null);}
 finally {globalThis.speechSynthesis=oldSpeech;globalThis.SpeechSynthesisUtterance=oldUtterance;}
});
test('device voice releases its word cue after a short pulse and on cancellation',async()=>{
 const previous={speech:globalThis.speechSynthesis,utterance:globalThis.SpeechSynthesisUtterance};let utterance;const levels=[];
 globalThis.SpeechSynthesisUtterance=class {};
 globalThis.speechSynthesis={speak:u=>{utterance=u;},cancel(){},getVoices:()=>[]};
 try{const controller=new AbortController(),pending=browserSpeak('Read a hint',controller.signal,{onLevel:l=>levels.push(l)});utterance.onstart();assert.equal(levels.at(-1),0);utterance.onboundary();assert.equal(levels.at(-1),.65);await new Promise(r=>setTimeout(r,150));assert.equal(levels.at(-1),0);utterance.onboundary();controller.abort();await pending;assert.equal(levels.at(-1),0);}
 finally{globalThis.speechSynthesis=previous.speech;globalThis.SpeechSynthesisUtterance=previous.utterance;}
});
