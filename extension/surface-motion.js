// Only the clipped shell changes size. Its inner content holds the destination
// width, so text and WebGL aren't stretched or resized on every frame.
export function surfaceMotion(panel,content,reduced){
 let animation=null,robotAnimation=null,last=null,disposed=false;
 const rect=()=>panel.getBoundingClientRect();
 function animate(before,after){
  last=after;
  if(reduced()||!before?.width||!after.width)return;
  if(Math.abs(before.width-after.width)<1&&Math.abs(before.height-after.height)<1)return;
  animation?.cancel();
  animation=panel.animate([{width:before.width+'px',height:before.height+'px'},{width:after.width+'px',height:after.height+'px'}],{duration:Math.min(360,220+Math.abs(after.height-before.height)*.15),easing:'cubic-bezier(.22,.8,.25,1)'});
  animation.onfinish=()=>{if(!disposed&&!panel.hidden)animate(last,rect());};
 }
 function update(change){
  const before=rect(),robot=content.querySelector('#robot'),robotBefore=robot?.getBoundingClientRect();
  animation?.cancel();robotAnimation?.cancel();change();const after=rect();animate(before,after);
  const robotAfter=robot?.getBoundingClientRect();
  if(!reduced()&&robotBefore?.width&&robotAfter?.width&&Math.hypot(robotBefore.left-robotAfter.left,robotBefore.top-robotAfter.top)>1){
   robotAnimation=robot.animate([{transform:`translate(${robotBefore.left-robotAfter.left}px,${robotBefore.top-robotAfter.top}px) scale(${robotBefore.width/robotAfter.width},${robotBefore.height/robotAfter.height})`},{transform:'none'}],{duration:320,easing:'cubic-bezier(.22,.8,.25,1)'});
  }
 }
 const observer=new ResizeObserver(()=>{if(disposed||panel.hidden)return;const next=rect();if(animation?.playState==='running')return;animate(last,next);});observer.observe(content);
 return {update,enter(origin){animate(origin,rect());if(!reduced())content.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:240,easing:'ease-out'});},reset(){animation?.cancel();robotAnimation?.cancel();last=rect();},dispose(){disposed=true;observer.disconnect();animation?.cancel();robotAnimation?.cancel();}};
}
