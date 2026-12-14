import {playPCM,speechChunks} from './pcm-voice.mjs';
import {browserSpeak} from './voice-call.mjs';
// Audio stays in memory. This player is shared by the website and coding-page
// guide; the extension worker fetches it directly from the paired backend.
export function naturalVoice({request,warmup,onNotice,fallback=browserSpeak,makeContext=()=>new (globalThis.AudioContext||globalThis.webkitAudioContext)()}){
 let context=null,source=null,warming=null,warmAbort=null,activeAbort=null;
 function prepareSpeech(){try{if(!context||context.state==='closed')context=makeContext();void context.resume().catch(()=>{});}catch{context=null;}if(warmup&&!warming){warmAbort=new AbortController();const signal=warmAbort.signal,pending=Promise.resolve().then(()=>signal.aborted?undefined:warmup(signal));warming=pending;void pending.catch(()=>{}).finally(()=>{if(warming===pending)warming=null;});}}
 function cancelSpeech(){activeAbort?.abort();activeAbort=null;try{source?.stop();}catch{}source=null;globalThis.speechSynthesis?.cancel();}
 function disposeSpeech(){warmAbort?.abort();warmAbort=null;warming=null;cancelSpeech();const old=context;context=null;void old?.close().catch(()=>{});}
 async function speak(text,signal,cues={}){
  if(signal?.aborted)return;
  const controller=new AbortController(),abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});activeAbort?.abort();activeAbort=controller;
  try{return await play(text,controller.signal,cues);}finally{signal?.removeEventListener('abort',abort);if(activeAbort===controller)activeAbort=null;}
 }
 async function play(text,signal,cues={}){
  if(signal?.aborted)return;
  cues.onPreparing?.();let result;
  try{result=await request({text},signal);if(signal?.aborted)return;if(!result?.ok||(!result.audioStream&&(result.mimeType!=='audio/wav'||!result.data)))throw new Error(result?.error||'Natural voice returned no audio.');}
  catch(e){if(signal?.aborted)return;onNotice?.((e.message||'Natural voice is unavailable.')+' Using your device’s voice for this reply.');await fallback(text,signal,cues);return;}
  if(!context)prepareSpeech();if(!context)throw new Error('Audio playback is unavailable. Your reply is saved in text.');
  if(result.audioStream){
   try{await playPCM(context,result.audioStream,signal,cues);}catch(error){if(signal?.aborted)return;if(error.audioStarted)throw error;onNotice?.((error.message||'Natural voice is unavailable.')+' Using your device’s voice for this reply.');await fallback(text,signal,cues);}return;
  }
  const audioContext=context,bytes=Uint8Array.from(atob(result.data),c=>c.charCodeAt(0));
  const buffer=await audioContext.decodeAudioData(bytes.buffer);if(signal?.aborted)return;
  await audioContext.resume();if(signal?.aborted)return;
  if(audioContext.state!=='running')throw new Error('Allow sound on this page, then retry the call. Your reply is saved in text.');
  await new Promise((resolve,reject)=>{
   let done=false,timer,watchdog;const node=audioContext.createBufferSource(),analyser=audioContext.createAnalyser();analyser.fftSize=512;const samples=new Float32Array(analyser.fftSize);
   source=node;node.buffer=buffer;node.connect(analyser);analyser.connect(audioContext.destination);
   function finish(error){if(done)return;done=true;clearInterval(timer);clearTimeout(watchdog);signal?.removeEventListener('abort',abort);node.onended=null;try{node.stop();}catch{}node.disconnect();analyser.disconnect();if(source===node)source=null;cues.onLevel?.(0);error?reject(error):resolve();}
   function abort(){finish();}
   signal?.addEventListener('abort',abort,{once:true});node.onended=()=>finish();
   if(signal?.aborted){finish();return;}
   try{node.start();cues.onStart?.();timer=setInterval(()=>{analyser.getFloatTimeDomainData(samples);const rms=Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0)/samples.length);cues.onLevel?.(Math.min(1,rms*7));},50);watchdog=setTimeout(()=>finish(new Error('Voice playback stopped. Your reply is saved in text.')),(buffer.duration+5)*1000);}
   catch(e){finish(e);}
  });
 }
 return {speak,prepareSpeech,cancelSpeech,disposeSpeech};
}
export async function requestSpeech(payload,signal,headers={}){
 const r=await fetch('/api/speech',{method:'POST',headers:{'Content-Type':'application/json',...('text' in payload?{Accept:'application/x-ndjson'}:{}),...headers},body:JSON.stringify(payload),signal,redirect:'error'});
 if(r.ok&&r.headers.get('Content-Type')?.startsWith('application/x-ndjson'))return {ok:true,audioStream:speechChunks(r,signal)};
 const data=await r.json();
 if(!r.ok)throw new Error(data.error||'Natural voice is unavailable.');return data;
}
