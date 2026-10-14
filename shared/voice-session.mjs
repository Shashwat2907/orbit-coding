import {voiceEndpoint} from './voice-endpoint.mjs';
// Recorded turns remain authoritative. Optional native recognition supplies
// live captions, but a recognition network failure must not stop recording.
// Audio is transient, limited to 20 seconds, and never saved as a snapshot.
export function voiceSession({onState,onTranscript,onError,onTurnEnd,onNotice,transcribe}){
 let recognition=null,recorder=null,stream=null,ctx=null,analyser=null,meter=null,timer=null,aborted=false,phase='idle',silence=null,delivered=false;
 function state(next){phase=next;onState?.(next,0);}
 function release(){clearTimeout(timer);clearTimeout(silence);clearInterval(meter);meter=null;stream?.getTracks().forEach(t=>t.stop());stream=null;ctx?.close();ctx=null;}
 function endCaptions(){clearTimeout(silence);if(!recognition)return;const old=recognition;recognition=null;old.onend=null;old.onerror=null;try{old.abort();}catch{}}
 function failure(message){aborted=true;endCaptions();if(recorder?.state==='recording')recorder.stop();release();state('error');onError?.(message);}
 async function start(recorded=false){
  aborted=false;delivered=false;
  const Speech=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;
  if(Speech&&!recorded){
   recognition=new Speech();recognition.lang='en-IN';recognition.continuous=true;recognition.interimResults=true;
   recognition.onstart=()=>{if(!aborted)state('listening');};recognition.onresult=e=>{if(aborted)return;let final='',interim='';for(let i=e.resultIndex;i<e.results.length;i++){if(e.results[i].isFinal)final+=e.results[i][0].transcript+' ';else interim+=e.results[i][0].transcript;}onTranscript?.(final.trim(),interim);clearTimeout(silence);if(onTurnEnd&&final.trim()&&!interim)silence=setTimeout(stop,1100);};
   recognition.onerror=e=>{if(aborted)return;failure(({ 'not-allowed':'Microphone permission was denied. Allow it in this site’s settings.','audio-capture':'No microphone is available.','network':'Browser dictation could not connect. Choose Record voice to use backend transcription.','no-speech':'No speech detected. Try again.'})[e.error]||'Dictation stopped. Try Record voice or type.');};
   recognition.onend=()=>{if(!aborted&&phase==='listening'){clearTimeout(silence);state('idle');finish();}};try{state('listening');recognition.start();}catch{failure('Browser dictation could not start. Choose Record voice.');}return;
  }
  if(!navigator.mediaDevices?.getUserMedia||!globalThis.MediaRecorder){failure('Microphone recording is unavailable. Use keyboard dictation.');return;}
  try{state('calibrating');stream=await navigator.mediaDevices.getUserMedia({audio:true});if(aborted){release();return;}const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t));if(!mime)throw new Error('No supported audio recording format.');recorder=new MediaRecorder(stream,{mimeType:mime});const chunks=[];
   recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onerror=()=>failure('Microphone recording stopped. Retry your turn.');recorder.onstop=async()=>{endCaptions();release();if(aborted)return;state('transcribing');try{const blob=new Blob(chunks,{type:mime});if(!blob.size)throw new Error('The microphone returned no audio. Check your input device.');if(blob.size>1000000)throw new Error('Recording is too large. Keep a turn under 20 seconds.');const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(blob);});const result=await transcribe({data,mimeType:mime.split(';')[0]});if(aborted)return;if(!result?.ok)throw new Error(result?.error||'Voice transcription failed.');onTranscript?.(result.text,'');state('idle');finish();}catch(e){if(!aborted)failure(e.message);}};
   recorder.start();phase='listening';onState?.('calibrating',0);timer=setTimeout(stop,20000);
   if(Speech){try{recognition=new Speech();recognition.lang='en-IN';recognition.continuous=true;recognition.interimResults=true;let caption='';recognition.onresult=e=>{if(aborted||phase!=='listening')return;let partial='';for(let i=e.resultIndex;i<e.results.length;i++){if(e.results[i].isFinal)caption+=e.results[i][0].transcript+' ';else partial+=e.results[i][0].transcript;}onTranscript?.('',(caption+partial).trim());clearTimeout(silence);if(onTurnEnd&&!meter&&caption.trim()&&!partial)silence=setTimeout(stop,1100);};recognition.onerror=()=>endCaptions();recognition.onend=()=>{};recognition.start();}catch{endCaptions();}}
   const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;if(Audio){try{const audioContext=new Audio();ctx=audioContext;await audioContext.resume();if(audioContext.state&&audioContext.state!=='running')throw new Error('Audio meter did not start.');if(aborted||phase!=='listening'){release();return;}analyser=ctx.createAnalyser();analyser.fftSize=512;ctx.createMediaStreamSource(stream).connect(analyser);const values=new Float32Array(analyser.fftSize),bytes=new Uint8Array(analyser.fftSize),endpoint=voiceEndpoint();clearTimeout(silence);
    const now=()=>globalThis.performance?.now?.()??Date.now();
    const tick=()=>{if(aborted||phase!=='listening')return;let rms;if(analyser.getFloatTimeDomainData){analyser.getFloatTimeDomainData(values);rms=Math.sqrt(values.reduce((n,v)=>n+v*v,0)/values.length);}else{analyser.getByteTimeDomainData(bytes);rms=Math.sqrt(bytes.reduce((n,v)=>n+((v-128)/128)**2,0)/bytes.length);}
     const measured=endpoint.sample(rms,now());onState?.(measured.ready?'listening':'calibrating',Math.min(1,Math.sqrt(rms)*2));if(onTurnEnd&&measured.end)stop();};
    // Endpoint timing must not depend on whether the character paints a frame.
    meter=setInterval(tick,40);tick();}catch{ctx?.close();ctx=null;onState?.('listening',0);onNotice?.('Audio pause detection is unavailable. Finish this turn manually; recording still works.');}}else{onState?.('listening',0);onNotice?.('Audio pause detection is unavailable. Finish this turn manually; recording still works.');}
  }catch(e){failure(e.name==='NotAllowedError'?'Microphone permission was denied. Allow it in this site’s settings.':e.message);}
 }
 function finish(){if(!aborted&&!delivered){delivered=true;onTurnEnd?.();}}
 function stop(){clearTimeout(silence);if(recorder?.state==='recording'){clearTimeout(timer);clearInterval(meter);meter=null;endCaptions();state('transcribing');recorder.stop();return;}if(recognition&&phase==='listening'){recognition.stop();return;}if(phase==='listening'){state('idle');finish();}}
 return {start,stop,dispose(){aborted=true;endCaptions();if(recorder?.state==='recording')recorder.stop();release();}};
}
