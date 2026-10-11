// Browser recognition first; an explicit recorded turn provides a backend
// transcription fallback. Audio is transient, limited to 20 seconds, and never
// saved as a learning snapshot.
export function voiceSession({onState,onTranscript,onError,onTurnEnd,transcribe}){
 let recognition=null,recorder=null,stream=null,ctx=null,analyser=null,frame=0,timer=null,aborted=false,phase='idle',silence=null,delivered=false,heard=false,quietSince=0,startedAt=0,voicedMs=0,lastLevelAt=0;
 function state(next){phase=next;onState?.(next,0);}
 function release(){clearTimeout(timer);clearTimeout(silence);cancelAnimationFrame(frame);stream?.getTracks().forEach(t=>t.stop());stream=null;ctx?.close();ctx=null;}
 function failure(message){release();state('error');onError?.(message);}
 async function start(recorded=false){
  aborted=false;delivered=false;heard=false;quietSince=0;startedAt=Date.now();voicedMs=0;lastLevelAt=startedAt;
  const Speech=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;
  if(Speech&&!recorded){
   recognition=new Speech();recognition.lang='en-IN';recognition.continuous=true;recognition.interimResults=true;
   recognition.onstart=()=>{if(!aborted)state('listening');};recognition.onresult=e=>{if(aborted)return;let final='',interim='';for(let i=e.resultIndex;i<e.results.length;i++){if(e.results[i].isFinal)final+=e.results[i][0].transcript+' ';else interim+=e.results[i][0].transcript;}onTranscript?.(final.trim(),interim);clearTimeout(silence);if(onTurnEnd&&final.trim()&&!interim)silence=setTimeout(stop,1100);};
   recognition.onerror=e=>{if(aborted)return;failure(({ 'not-allowed':'Microphone permission was denied. Allow it in this site’s settings.','audio-capture':'No microphone is available.','network':'Browser dictation could not connect. Choose Record voice to use backend transcription.','no-speech':'No speech detected. Try again.'})[e.error]||'Dictation stopped. Try Record voice or type.');};
   recognition.onend=()=>{if(!aborted&&phase==='listening'){clearTimeout(silence);state('idle');finish();}};try{state('listening');recognition.start();}catch{failure('Browser dictation could not start. Choose Record voice.');}return;
  }
  if(!navigator.mediaDevices?.getUserMedia||!globalThis.MediaRecorder){failure('Microphone recording is unavailable. Use keyboard dictation.');return;}
  try{stream=await navigator.mediaDevices.getUserMedia({audio:true});if(aborted){release();return;}const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t));if(!mime)throw new Error('No supported audio recording format.');recorder=new MediaRecorder(stream,{mimeType:mime});const chunks=[];
   recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onstop=async()=>{const speechDetected=heard||!ctx;release();if(aborted)return;if(onTurnEnd&&!speechDetected){failure('No speech detected. Retry the microphone or use text.');return;}state('transcribing');try{const blob=new Blob(chunks,{type:mime});if(blob.size>1000000)throw new Error('Recording is too large. Keep a turn under 20 seconds.');const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(blob);});const result=await transcribe({data,mimeType:mime.split(';')[0]});if(aborted)return;if(!result?.ok)throw new Error(result?.error||'Voice transcription failed.');onTranscript?.(result.text,'');state('idle');finish();}catch(e){if(!aborted)failure(e.message);}};
   recorder.start();state('listening');timer=setTimeout(stop,20000);
   const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;if(Audio){ctx=new Audio();await ctx.resume();if(aborted){release();return;}analyser=ctx.createAnalyser();analyser.fftSize=512;ctx.createMediaStreamSource(stream).connect(analyser);const values=new Uint8Array(analyser.fftSize);let noise=.006;const tick=()=>{if(phase!=='listening')return;analyser.getByteTimeDomainData(values);const rms=Math.sqrt(values.reduce((n,v)=>n+((v-128)/128)**2,0)/values.length);const level=Math.min(1,rms*7);onState?.('listening',level);if(onTurnEnd){const now=Date.now(),elapsed=Math.min(60,Math.max(0,now-lastLevelAt));lastLevelAt=now;const voiced=rms>Math.max(.015,noise*2.8);if(!heard&&!voiced)noise=noise*.97+rms*.03;if(voiced){voicedMs+=elapsed;heard=voicedMs>=240;quietSince=0;}else if(heard){quietSince ||= now;if(now-quietSince>1200){stop();return;}}}frame=requestAnimationFrame(tick);};tick();}
  }catch(e){failure(e.name==='NotAllowedError'?'Microphone permission was denied. Allow it in this site’s settings.':e.message);}
 }
 function finish(){if(!aborted&&!delivered){delivered=true;onTurnEnd?.();}}
 function stop(){clearTimeout(silence);if(recognition&&phase==='listening'){recognition.stop();return;}if(recorder?.state==='recording')recorder.stop();else if(phase==='listening'){state('idle');finish();}}
 return {start,stop,dispose(){aborted=true;recognition?.abort();if(recorder?.state==='recording')recorder.stop();release();}};
}
