// Only the clipped shell changes size. Its inner content holds the destination
// width, so text and WebGL aren't stretched or resized on every frame.
export function surfaceMotion(panel,content,reduced){
 let animation=null,contentAnimation=null,robotAnimation=null,fadeAnimation=null,last=null,disposed=false,leaving=false;
 const rect=()=>panel.getBoundingClientRect();
 // Read the destination from the inner surface. Reading the animated shell
 // here would mistake an intermediate frame for the requested window state.
 function destination(){const r=rect();if(!content.offsetWidth)return r;const width=content.offsetWidth+2,height=content.offsetHeight+2;return {width,height,left:r.right-width,top:r.bottom-height};}
 function animate(before,after){
  if(animation?.playState==='running'&&last&&Math.abs(last.width-after.width)<1&&Math.abs(last.height-after.height)<1)return;
  last=after;
  if(reduced()||!before?.width||!after.width){animation?.cancel();contentAnimation?.cancel();return;}
  if(Math.abs(before.width-after.width)<1&&Math.abs(before.height-after.height)<1){animation?.cancel();contentAnimation?.cancel();return;}
  animation?.cancel();contentAnimation?.cancel();
  const timing={duration:320,easing:'cubic-bezier(.22,1,.36,1)'};
  // Match the shell's changing top/left, so the destination-size content keeps
  // its bottom/right anchor throughout the morph (especially the composer).
  contentAnimation=content.animate([{transform:`translate(${before.width-after.width}px,${before.height-after.height}px)`},{transform:'none'}],timing);
  animation=panel.animate([{width:before.width+'px',height:before.height+'px'},{width:after.width+'px',height:after.height+'px'}],timing);
  animation.onfinish=()=>{if(!disposed&&!leaving&&!panel.hidden)animate(last,destination());};
 }
 function update(change){
  const before=rect(),robot=content.querySelector('#robot'),robotBefore=robot?.getBoundingClientRect();
  if(leaving||disposed)return;change();const after=destination();animate(before,after);
  const robotAfter=robot?.getBoundingClientRect();
  if(!reduced()&&robotBefore?.width&&robotAfter?.width&&Math.hypot(robotBefore.left-robotAfter.left,robotBefore.top-robotAfter.top)>1){
   robotAnimation?.cancel();robotAnimation=robot.animate([{transform:`translate(${robotBefore.left-robotAfter.left}px,${robotBefore.top-robotAfter.top}px) scale(${robotBefore.width/robotAfter.width},${robotBefore.height/robotAfter.height})`},{transform:'none'}],{duration:320,easing:'cubic-bezier(.22,1,.36,1)'});
  }
 }
 const observer=new ResizeObserver(()=>{if(disposed||leaving||panel.hidden)return;const next=destination();if(animation?.playState==='running')return;animate(last,next);});observer.observe(content);
 return {update,enter(origin){leaving=false;animate(origin,destination());if(!reduced())fadeAnimation=content.animate([{opacity:0},{opacity:1}],{duration:180,easing:'ease-out'});},exit(target,finish){leaving=true;const from=rect();animation?.cancel();contentAnimation?.cancel();robotAnimation?.cancel();fadeAnimation?.cancel();if(reduced()){finish();return;}const timing={duration:280,easing:'cubic-bezier(.65,0,.35,1)'};contentAnimation=content.animate([{opacity:1,transform:'none'},{opacity:0,transform:`translate(${target.width-from.width}px,${target.height-from.height}px)`}],timing);animation=panel.animate([{width:from.width+'px',height:from.height+'px',opacity:1},{width:target.width+'px',height:target.height+'px',opacity:0}],timing);animation.onfinish=()=>{leaving=false;finish();};},reset(){leaving=false;animation?.cancel();contentAnimation?.cancel();robotAnimation?.cancel();fadeAnimation?.cancel();content.getAnimations?.().forEach(a=>a.cancel());last=destination();},dispose(){disposed=true;observer.disconnect();animation?.cancel();contentAnimation?.cancel();robotAnimation?.cancel();fadeAnimation?.cancel();}};
}
