// A curved departure and gentle landing keep guidance spatially legible.
// Positions are viewport pixels; no scrolling or editor mutation happens here.
export function companionTravel(start,end){
 const dx=end.left-start.left,dy=end.top-start.top,distance=Math.hypot(dx,dy);
 const bend=Math.min(110,distance*.18),direction=dx<0?-1:1;
 const frames=Array.from({length:17},(_,i)=>{
  const t=i/16,arc=Math.sin(Math.PI*t),x=dx*t,y=dy*t-bend*arc;
  return {transform:`translate3d(${x}px,${y}px,0) rotate(${direction*Math.sin(Math.PI*t)*9}deg)`,offset:t};
 });
 return {frames,duration:Math.max(360,Math.min(900,280+distance*.48))};
}
