// Opt-in local diagnostics. No record contents, network calls or saved telemetry.
// Samples actual frame spacing in the first 300ms after a dialog mounts.
export function observeDialogMotion(dialog:HTMLDialogElement){
 if(process.env.NODE_ENV!=='development'||!new URLSearchParams(location.search).has('motion-check'))return ()=>{};
 let frame=0,started=0,last=0;const gaps:number[]=[];
 const sample=(time:number)=>{
  if(!started)started=time;if(last)gaps.push(time-last);last=time;
  if(time-started<300){frame=requestAnimationFrame(sample);return;}
  dialog.dataset.motionCheck=JSON.stringify({samples:gaps.length,longFrames:gaps.filter(g=>g>34).length,maxGapMs:Math.round(Math.max(0,...gaps)),hidden:document.hidden});
 };
 frame=requestAnimationFrame(sample);
 return()=>cancelAnimationFrame(frame);
}
