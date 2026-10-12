// Opt-in loopback diagnostics. No record contents, network calls or saved telemetry.
// The browser can attribute long frames to scripts/style work when supported.
type FrameEntry=PerformanceEntry&{blockingDuration?:number;renderStart?:number;styleAndLayoutStart?:number;scripts?:Array<{duration:number;sourceURL?:string;invokerType?:string;forcedStyleAndLayoutDuration?:number}>};
export function motionCheckEnabled(){return typeof location!=='undefined'&&['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&new URLSearchParams(location.search).has('motion-check');}
export function recordRender(id:string,phase:string,actual:number,base:number){
 if(!motionCheckEnabled())return;
 const root=document.documentElement;let previous:unknown[]=[];
 try{const parsed:unknown=JSON.parse(root.dataset.renderCheck||'[]');if(Array.isArray(parsed))previous=parsed;}catch{/* Diagnostics must not break the real interaction. */}
 root.dataset.renderCheck=JSON.stringify([...previous,{surface:id,phase,actualMs:Math.round(actual*100)/100,baseMs:Math.round(base*100)/100}].slice(-12));
}
export function safeFrame(entry:FrameEntry){
 const round=(n:number|undefined)=>Math.round(n||0);
 return {durationMs:round(entry.duration),blockingMs:round(entry.blockingDuration),renderMs:entry.renderStart?round(entry.startTime+entry.duration-entry.renderStart):0,styleLayoutMs:entry.styleAndLayoutStart?round(entry.startTime+entry.duration-entry.styleAndLayoutStart):0,scripts:(entry.scripts||[]).slice(0,8).map(script=>({durationMs:round(script.duration),source:(()=>{try{const url=new URL(script.sourceURL||'');return /^https?:$/.test(url.protocol)?url.pathname.split('/').at(-1)?.slice(0,100)||'unattributed':'unattributed';}catch{return 'unattributed';}})(),kind:script.invokerType,forcedLayoutMs:round(script.forcedStyleAndLayoutDuration)}))};
}
export function observeDialogMotion(dialog:HTMLDialogElement){
 if(!motionCheckEnabled())return ()=>{};
 let frame=0,started=0,last=0,until=Infinity;const gaps:number[]=[],entries:ReturnType<typeof safeFrame>[]=[];
 const since=performance.now()-250,supported=typeof PerformanceObserver!=='undefined'&&PerformanceObserver.supportedEntryTypes?.includes('long-animation-frame')===true;
 const collect=(items:PerformanceEntry[])=>{for(const entry of items)if(entry.startTime>=since&&entry.startTime<=until&&entries.length<12)entries.push(safeFrame(entry));};
 const observer=supported?new PerformanceObserver(list=>collect(list.getEntries())):null;
 observer?.observe({type:'long-animation-frame',buffered:true});
 const sample=(time:number)=>{
  if(!started)started=time;if(last)gaps.push(time-last);last=time;
  if(time-started<300){frame=requestAnimationFrame(sample);return;}
  until=performance.now();
  // The final sampled frame is attributed only after it paints. Drain on the
  // following frame rather than disconnecting before its timing is published.
  frame=requestAnimationFrame(()=>{if(observer)collect(observer.takeRecords());observer?.disconnect();dialog.dataset.motionCheck=JSON.stringify({samples:gaps.length,longFrames:gaps.filter(g=>g>34).length,maxGapMs:Math.round(Math.max(0,...gaps)),hidden:document.hidden,attributionSupported:supported,entries});});
 };
 frame=requestAnimationFrame(sample);
 return()=>{cancelAnimationFrame(frame);observer?.disconnect();};
}
