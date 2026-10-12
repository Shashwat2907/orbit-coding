// Updates reuse the pending frame; time pauses with the page so returning cannot
// jump to a different pose. The same clock drives the website and extension.
export function orbyLoop(paint,{request=requestAnimationFrame,cancel=cancelAnimationFrame,onError=()=>{}}={}){
 let frame=0,last=null,time=0,active=false,continuous=true,disposed=false;
 function schedule(){if(active&&!disposed&&!frame)frame=request(tick);}
 function tick(now){
  frame=0;if(!active||disposed)return;
  const elapsed=last===null?1/60:Math.max((now-last)/1000,0),delta=Math.min(elapsed,.05);
  last=now;time+=delta;
  try{paint(time,delta,elapsed);}catch(error){active=false;onError(error);return;}
  if(continuous)schedule();
 }
 return {invalidate:schedule,setActive(value){if(value===active)return;active=value;last=null;if(active)schedule();else{cancel(frame);frame=0;}},setContinuous(value){continuous=value;schedule();},dispose(){disposed=true;active=false;cancel(frame);frame=0;}};
}
