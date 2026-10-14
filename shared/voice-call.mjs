import {voiceSession} from './voice-session.mjs';
// Turn based call, not a realtime audio transport. Recognition is stopped while
// Orby speaks, so its own voice cannot become the learner's next question.
export function voiceCall({respond,transcribe,onState,onTranscript,onError,onNotice,makeSession=voiceSession,speak=browserSpeak,prepareSpeech,disposeSpeech,cancelSpeech=()=>globalThis.speechSynthesis?.cancel()}){
 let active=false,generation=0,session=null,text='',phase='idle',recorded=false,speechAbort=null;
 const state=(next,level=0)=>{phase=next;onState?.(next,level);};
 function halt(){generation++;session?.dispose();session=null;speechAbort?.abort();speechAbort=null;cancelSpeech();}
 function pause(message){halt();state('paused');onError?.(message);}
 async function listen(){
  if(!active)return;session?.dispose();const token=generation;text='';onTranscript?.('','');
  session=makeSession({onNotice:message=>{if(active&&token===generation)onNotice?.(message);},onState:(next,level)=>{if(!active||token!==generation)return;if(next==='calibrating'||next==='listening'||next==='transcribing')state(next,level);},onTranscript:(final,interim)=>{if(!active||token!==generation)return;if(final)text+=(text?' ':'')+final;onTranscript?.(text,interim);},onError:message=>{if(active&&token===generation)pause(message);},onTurnEnd:()=>{if(active&&token===generation)void answer();},transcribe});
  state(recorded?'calibrating':'listening');await session.start(recorded);
 }
 async function answer(){
  if(!active||!['listening','transcribing'].includes(phase))return;
  const question=text.trim();if(!question){pause('No words were captured. Retry or switch to text.');return;}
  session?.dispose();session=null;const token=++generation;state('thinking');
  try{const response=await respond(question);if(!active||token!==generation)return;if(!response)throw new Error('Your turn was saved but the response is pending. Return to text to see its status.');await play(response,token);}

  catch(e){if(active&&token===generation)pause(e.message||'The call stopped. Your saved conversation is available in text.');}
 }
 async function play(response,token=generation){
  if(!active||token!==generation)return;onTranscript?.(response,'');state('thinking');speechAbort=new AbortController();
  try{await speak(response,speechAbort.signal,{onPreparing:()=>{if(active&&token===generation)state('thinking');},onStart:()=>{if(active&&token===generation)state('speaking',0);},onLevel:level=>{if(active&&token===generation)state('speaking',level);}});if(token===generation)speechAbort=null;if(active&&token===generation)await listen();}
  catch(e){if(active&&token===generation)pause(e.message||'Voice playback stopped.');}
 }
 return {
  async start(useRecorded=false){halt();prepareSpeech?.();active=true;recorded=useRecorded;await listen();},
  finish(){session?.stop();},
  async reply(text){if(!active)return;halt();await play(text);},
  async interrupt(){if(!active)return;halt();await listen();},
  end(){active=false;halt();disposeSpeech?.();state('idle');},
  dispose(){active=false;halt();disposeSpeech?.();},
 };
}
export function browserSpeak(text,signal,{onStart,onBoundary,onLevel}={}){
 return new Promise((resolve,reject)=>{
  if(!globalThis.speechSynthesis||!globalThis.SpeechSynthesisUtterance){reject(new Error('Spoken replies are unavailable in this browser. Your answer is saved in text.'));return;}
  if(signal?.aborted){resolve();return;}
  const speech=new SpeechSynthesisUtterance(text);speech.lang='en-IN';speech.rate=1;let done=false,timer,pulse;
  function finish(error){if(done)return;done=true;clearTimeout(timer);clearTimeout(pulse);onLevel?.(0);signal?.removeEventListener('abort',abort);speech.onend=null;speech.onerror=null;speech.onstart=null;speech.onboundary=null;if(error)reject(error);else resolve();}
  function abort(){globalThis.speechSynthesis.cancel();finish();}
  speech.onend=()=>finish();speech.onerror=e=>finish(new Error('Voice playback stopped ('+e.error+'). Your answer is saved in text.'));
  speech.onstart=()=>{onStart?.();onLevel?.(0);};speech.onboundary=()=>{onBoundary?.();onLevel?.(.65);clearTimeout(pulse);pulse=setTimeout(()=>onLevel?.(0),130);};
  const voices=globalThis.speechSynthesis.getVoices?.()||[];speech.voice=preferredVoice(voices);if(speech.voice)speech.lang=speech.voice.lang;
  globalThis.speechSynthesis.resume?.();
  signal?.addEventListener('abort',abort,{once:true});
  timer=setTimeout(()=>{globalThis.speechSynthesis.cancel();finish(new Error('Voice playback timed out. Return to text or retry the call.'));},Math.max(20000,Math.min(120000,text.length*90)));
  globalThis.speechSynthesis.speak(speech);
 });
}
export function preferredVoice(voices){
 const score=v=>(/natural|neural|premium|enhanced|google/i.test(v.name||'')?100:0)+(v.lang==='en-IN'?20:0)+(v.default?5:0)+(v.localService?1:0)-(/compact|espeak/i.test(v.name||'')?80:0);
 return voices.filter(v=>/^en(?:-|$)/i.test(v.lang)).sort((a,b)=>score(b)-score(a))[0]||null;
}
