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
 let frame=0,last=0,until=Infinity,deadline=performance.now()+1500,disposed=false;const gaps:number[]=[],pauses:{atMs:number;gapMs:number}[]=[],entries:ReturnType<typeof safeFrame>[]=[],events:{kind:string;atMs:number;width?:number;height?:number}[]=[];
 const since=performance.now()-250,supported=typeof PerformanceObserver!=='undefined'&&PerformanceObserver.supportedEntryTypes?.includes('long-animation-frame')===true;
 const collect=(items:PerformanceEntry[])=>{for(const entry of items)if(entry.startTime>=since&&entry.startTime<=until&&entries.length<12)entries.push(safeFrame(entry));};
 const observer=supported?new PerformanceObserver(list=>collect(list.getEntries())):null;
 observer?.observe({type:'long-animation-frame',buffered:true});
 const publish=()=>{
  if(observer)collect(observer.takeRecords());
  const sorted=[...gaps].sort((a,b)=>a-b),median=sorted[Math.floor(sorted.length/2)]||0;
  const value={surface:dialog.classList.contains('dialog-command')?'command':dialog.classList.contains('dialog-inspector')?'inspector':'dialog',samples:gaps.length,longFrames:gaps.filter(g=>g>34).length,missedCadence:gaps.filter(g=>median&&g>median*1.5).length,medianGapMs:Math.round(median*10)/10,maxGapMs:Math.round(Math.max(0,...gaps)),hidden:document.hidden,attributionSupported:supported,entries,events,pauses};
  dialog.dataset.motionCheck=JSON.stringify(value);
  const root=document.documentElement;let history:unknown[]=[];
  try{const parsed:unknown=JSON.parse(root.dataset.motionHistory||'[]');if(Array.isArray(parsed))history=parsed;}catch{/* Local diagnostics never affect the interaction. */}
  root.dataset.motionHistory=JSON.stringify([...history,value].slice(-8));
 };
 const wake=(kind:string,width?:number,height?:number)=>{
  if(disposed)return;
  deadline=performance.now()+1500;
  if(events.length<24)events.push({kind,atMs:Math.round(performance.now()-since),...(width===undefined?{}:{width:Math.round(width),height:Math.round(height||0)})});
  if(!frame){last=0;frame=requestAnimationFrame(sample);}
 };
 const transition=(event:TransitionEvent)=>{if(event.target===dialog)wake(event.type+':'+event.propertyName);};
 dialog.addEventListener('transitionrun',transition);dialog.addEventListener('transitionend',transition);dialog.addEventListener('transitioncancel',transition);
 const resize=new ResizeObserver(items=>{const rect=items[0]?.contentRect;if(rect)wake('resize',rect.width,rect.height);});resize.observe(dialog);
 const classes=new MutationObserver(()=>{if(dialog.classList.contains('is-leaving'))wake('dismiss');});classes.observe(dialog,{attributes:true,attributeFilter:['class']});
 const sample=(time:number)=>{
  frame=0;
  if(last){const gap=time-last;if(gaps.length===600)gaps.shift();gaps.push(gap);if(gap>17&&pauses.length<24)pauses.push({atMs:Math.round(time-since),gapMs:Math.round(gap)});}last=time;
  if(time<deadline){frame=requestAnimationFrame(sample);return;}
  // The final sampled frame is attributed only after it paints. Drain on the
  // following frame rather than disconnecting before its timing is published.
  frame=requestAnimationFrame(()=>{frame=0;publish();});
 };
 frame=requestAnimationFrame(sample);
 return()=>{disposed=true;until=performance.now();cancelAnimationFrame(frame);publish();observer?.disconnect();resize.disconnect();classes.disconnect();dialog.removeEventListener('transitionrun',transition);dialog.removeEventListener('transitionend',transition);dialog.removeEventListener('transitioncancel',transition);};
}
