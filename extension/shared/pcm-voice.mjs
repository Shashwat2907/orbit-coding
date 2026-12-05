// One synthesis response, played in order. Audio stays in memory and no new
// microphone turn begins until both the stream and scheduled samples finish.
export async function playPCM(context,chunks,signal,cues={}){
 const nodes=new Set(),analyser=context.createAnalyser();analyser.fftSize=512;analyser.connect(context.destination);
 const samples=new Float32Array(analyser.fftSize);let next=0,total=0,started=false,inputDone=false,stopped=false,timer,watchdog,startCue,timedOut=false;
 let resolveDrain;const drained=new Promise(resolve=>{resolveDrain=resolve;});
 function stop(){if(stopped)return;stopped=true;clearInterval(timer);clearTimeout(watchdog);clearTimeout(startCue);for(const node of nodes){node.onended=null;try{node.stop();}catch{}node.disconnect();}nodes.clear();analyser.disconnect();cues.onLevel?.(0);resolveDrain();}
 const abort=()=>stop();signal?.addEventListener('abort',abort,{once:true});
 try{
  if(signal?.aborted)return;
  await context.resume();if(signal?.aborted)return;
  if(context.state!=='running')throw new Error('Allow sound on this page, then retry the call. Your reply is saved in text.');
  for await(const chunk of chunks){
   if(stopped||signal?.aborted)break;
   if(chunk.sampleRate!==24000||chunk.format!=='s16le'||typeof chunk.data!=='string'||chunk.data.length>2000000||chunk.data.length%4||!/^[A-Za-z0-9+/]*={0,2}$/.test(chunk.data))throw new Error('Unsupported streaming voice format.');
   const binary=atob(chunk.data);total+=binary.length;if(!binary.length||binary.length%2||total>9000000)throw new Error('Natural voice returned an invalid recording.');
   const buffer=context.createBuffer(1,binary.length/2,24000),channel=buffer.getChannelData(0);
   for(let i=0;i<channel.length;i++){const value=binary.charCodeAt(i*2)|(binary.charCodeAt(i*2+1)<<8);channel[i]=(value>=32768?value-65536:value)/32768;}
   const node=context.createBufferSource();node.buffer=buffer;node.connect(analyser);nodes.add(node);
   node.onended=()=>{node.onended=null;nodes.delete(node);node.disconnect();if(inputDone&&!nodes.size)resolveDrain();};
   // A short initial lead lets adjacent chunks meet on the audio clock. Later
   // chunks join the scheduled tail, rather than resetting playback each time.
   const when=Math.max(next,context.currentTime+.04);node.start(when);next=when+buffer.duration;
   if(!started){started=true;startCue=setTimeout(()=>{if(!stopped&&!signal?.aborted)cues.onStart?.();},Math.max(0,(when-context.currentTime)*1000));timer=setInterval(()=>{analyser.getFloatTimeDomainData(samples);const rms=Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0)/samples.length);cues.onLevel?.(Math.min(1,rms*7));},50);watchdog=setTimeout(()=>{timedOut=true;stop();},200000);}
  }
  inputDone=true;if(!nodes.size)resolveDrain();await drained;if(timedOut)throw new Error('Voice playback timed out.');
  if(!started&&!signal?.aborted)throw new Error('Natural voice returned no audio.');
 }catch(error){if(signal?.aborted)return;const failure=new Error(started?'Voice playback was interrupted. Your complete answer is saved in text.':error.message||'Natural voice is unavailable.');failure.audioStarted=started;throw failure;}
 finally{signal?.removeEventListener('abort',abort);stop();}
}

export async function* speechChunks(response,signal){
 if(!response.body)throw new Error('Natural voice returned no audio stream.');
 const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',bytes=0,done=false;
 const abort=()=>{void reader.cancel().catch(()=>{});};signal?.addEventListener('abort',abort,{once:true});
 try{
  if(signal?.aborted)return;
  for(;;){const part=await reader.read();if(signal?.aborted)return;if(part.done)break;bytes+=part.value.byteLength;if(bytes>16000000)throw new Error('Natural voice exceeded its recording limit.');buffer+=decoder.decode(part.value,{stream:true});
   let end;while((end=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,end);buffer=buffer.slice(end+1);if(!line.trim())continue;let value;try{value=JSON.parse(line);}catch{throw new Error('The voice connection was interrupted.');}
    if(done)throw new Error('Invalid voice stream.');
    if(value.type==='error')throw new Error(typeof value.error==='string'?value.error:'Natural voice was interrupted.');
    if(value.type==='audio')yield value;
    else if(value.type==='done')done=true;
    else throw new Error('Invalid voice stream.');
   }
   if(buffer.length>2200000)throw new Error('Natural voice exceeded its chunk limit.');
  }
  buffer+=decoder.decode();if(buffer.trim()||!done)throw new Error('The voice connection was interrupted.');
 }finally{signal?.removeEventListener('abort',abort);await reader.cancel().catch(()=>{});reader.releaseLock();}
}
