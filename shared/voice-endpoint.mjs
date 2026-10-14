// Local energy endpointing, not speech recognition. A short microphone baseline
// and separate attack/release thresholds tolerate steady room noise and clicks.
export function voiceEndpoint({pauseMs=1200,warmupMs=240,attackMs=180}={}) {
 let started,last,noise=.0003,samples=[],attack=0,heard=false,quiet=0,finished=false;
 return {sample(value,now){
  const rms=Number.isFinite(value)?Math.max(0,value):0;
  if(started===undefined){started=last=now;}
  const elapsed=Math.min(80,Math.max(0,now-last));last=now;
  if(now-started<warmupMs){samples.push(rms);return {ready:false,voiced:false,end:false};}
  if(samples.length){samples.sort((a,b)=>a-b);noise=Math.max(.0003,samples[Math.floor(samples.length*.2)]);samples=[];}
  const onset=Math.max(.0025,noise*2.5);
  if(rms<onset)noise+=(rms-noise)*(1-Math.exp(-elapsed/(rms>noise?450:160)));
  const release=Math.max(.0018,noise*1.8);
  const voiced=rms>(attack>0||heard&&quiet===0?release:onset);
  if(voiced){attack+=elapsed;if(attack>=attackMs)heard=true;quiet=0;}
  else {attack=0;if(heard)quiet+=elapsed;

  }
  if(heard&&quiet>=pauseMs)finished=true;
  return {ready:true,voiced,end:finished};
 }};
}
