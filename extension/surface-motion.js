// Only the clipped shell changes size. Its inner content holds the destination
// width, so text and WebGL aren't stretched or resized on every frame.
export function surfaceMotion(panel,content,reduced){
 let animation=null,contentAnimation=null,robotAnimation=null,last=null,disposed=false,leaving=false;
 const rect=()=>panel.getBoundingClientRect();
 function animate(before,after){
  last=after;
  if(reduced()||!before?.width||!after.width)return;
  if(Math.abs(before.width-after.width)<1&&Math.abs(before.height-after.height)<1)return;
  animation?.cancel();contentAnimation?.cancel();
  const timing={duration:Math.min(360,220+Math.abs(after.height-before.height)*.15),easing:'cubic-bezier(.22,.8,.25,1)'};
  // Match the shell's changing top/left, so the destination-size content keeps
  // its bottom/right anchor throughout the morph (especially the composer).
  contentAnimation=content.animate([{transform:`translate(${before.width-after.width}px,${before.height-after.height}px)`},{transform:'none'}],timing);
  animation=panel.animate([{width:before.width+'px',height:before.height+'px'},{width:after.width+'px',height:after.height+'px'}],timing);
  animation.onfinish=()=>{if(!disposed&&!panel.hidden)animate(last,rect());};
 }
 function update(change){
  const before=rect(),robot=content.querySelector('#robot'),robotBefore=robot?.getBoundingClientRect();
  animation?.cancel();contentAnimation?.cancel();robotAnimation?.cancel();change();const after=rect();animate(before,after);
  const robotAfter=robot?.getBoundingClientRect();
  if(!reduced()&&robotBefore?.width&&robotAfter?.width&&Math.hypot(robotBefore.left-robotAfter.left,robotBefore.top-robotAfter.top)>1){
   robotAnimation=robot.animate([{transform:`translate(${robotBefore.left-robotAfter.left}px,${robotBefore.top-robotAfter.top}px) scale(${robotBefore.width/robotAfter.width},${robotBefore.height/robotAfter.height})`},{transform:'none'}],{duration:320,easing:'cubic-bezier(.22,.8,.25,1)'});
  }
 }
 const observer=new ResizeObserver(()=>{if(disposed||leaving||panel.hidden)return;const next=rect();if(animation?.playState==='running')return;animate(last,next);});observer.observe(content);
 return {update,enter(origin){leaving=false;animate(origin,rect());if(!reduced())content.animate([{opacity:0},{opacity:1}],{duration:240,easing:'ease-out'});},exit(destination,finish){leaving=true;animation?.cancel();contentAnimation?.cancel();robotAnimation?.cancel();if(reduced()){finish();return;}const from=rect(),timing={duration:240,easing:'cubic-bezier(.55,0,.85,.3)'};contentAnimation=content.animate([{opacity:1,transform:'none'},{opacity:0,transform:`translate(${destination.width-from.width}px,${destination.height-from.height}px)`}],timing);animation=panel.animate([{width:from.width+'px',height:from.height+'px',opacity:1},{width:destination.width+'px',height:destination.height+'px',opacity:0}],timing);animation.onfinish=()=>{leaving=false;finish();};},reset(){leaving=false;animation?.cancel();contentAnimation?.cancel();robotAnimation?.cancel();content.getAnimations?.().forEach(a=>a.cancel());last=rect();},dispose(){disposed=true;observer.disconnect();animation?.cancel();contentAnimation?.cancel();robotAnimation?.cancel();}};
}
