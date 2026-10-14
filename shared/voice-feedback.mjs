// Fast audio feedback bypasses React and inherited CSS custom properties.
// These bars show an amplitude envelope, not individual frequency bands.
export function voiceFeedback(host,phase,value,{reduced}={}) {
 if(!host)return;
 const level=Number.isFinite(value)?Math.max(0,Math.min(1,value)):0;
 const active=phase==='listening'||phase==='speaking';
 const gentle=reduced??(host.ownerDocument?.documentElement?.dataset.motion==='off'||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
 for(const wave of host.querySelectorAll('.voice-wave,.voice-input-wave,.waveform')){
  const bars=wave.querySelectorAll('i'),center=(bars.length-1)/2;
  bars.forEach((bar,index)=>{const gain=1.25-Math.abs(index-center)*.2;bar.style.transform='scaleY('+(gentle?.45:active?.14+Math.min(.86,level*gain):.14)+')';bar.style.opacity=String(active?.45+level*.55:.35);});
 }
 for(const character of host.querySelectorAll('.orby-scene')){
  character.dispatchEvent(new CustomEvent('orbit-voice-level',{detail:active&&!gentle?level:0}));
 }
}
