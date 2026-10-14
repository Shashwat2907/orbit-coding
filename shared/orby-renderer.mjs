import {Scene,PerspectiveCamera,WebGLRenderer,AmbientLight,DirectionalLight,SRGBColorSpace} from 'three';
import {createOrby} from './orby-model.mjs';
import {orbyLoop} from './orby-loop.mjs';
import {orbyCameraDistance} from './orby-camera.mjs';
/**
 * @param {HTMLElement} host
 * @param {{onReady?:()=>void,onError?:(error:unknown)=>void,gaze?:{current:{x:number,y:number}},trackPointer?:boolean,decayLevel?:boolean,reduced?:boolean,toneMapping?:import('three').ToneMapping}} [options]
 */
export function mountOrby(host,{onReady=()=>{},onError=()=>{},gaze,trackPointer=true,decayLevel=true,reduced:reducedOverride,toneMapping}={}){
 let state='attentive',level=0,x=0,y=0,width=0,height=0,prepared=false,disposed=false,shown=false,reduced=reducedOverride,samples=0;
 const timings=[],media=matchMedia('(prefers-reduced-motion: reduce)'),scene=new Scene();
 const camera=new PerspectiveCamera(37,1,.1,20);camera.position.set(0,.15,3.4);
 const renderer=new WebGLRenderer({alpha:true,antialias:true,powerPreference:'default'});
 const rig=createOrby();scene.add(rig.root);
 renderer.outputColorSpace=SRGBColorSpace;if(toneMapping!==undefined)renderer.toneMapping=toneMapping;renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));host.prepend(renderer.domElement);
 scene.add(new AmbientLight(0xffffff,1.1));const key=new DirectionalLight(0xffffff,2.5);key.position.set(2,3,4);scene.add(key);const fill=new DirectionalLight('#cdb9ed',2);fill.position.set(-3,1,-2);scene.add(fill);
 const motionCheck=['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&new URLSearchParams(location.search).has('motion-check');
 const loop=orbyLoop((time,delta,elapsed)=>{
  if(decayLevel)level*=Math.exp(-delta*6);
  const p=gaze?.current||{x,y};rig.update(state,time,delta,{reduced:reduced??media.matches,x:p.x,y:p.y,level});renderer.render(scene,camera);
  if(!shown){shown=true;host.dataset.renderer='ready';onReady();}
  timings.push(elapsed*1000);if(timings.length>120)timings.shift();
  if(motionCheck&&++samples%30===0)host.dataset.orbyTiming=JSON.stringify(timing());
 },{onError:fail});
 function fail(error){if(disposed)return;host.dataset.renderer='error';loop.setActive(false);onError(error);}
 function refresh(){loop.setContinuous(!(reduced??media.matches));loop.setActive(prepared&&width>0&&height>0&&!document.hidden);loop.invalidate();}
 function resize(){const nextWidth=host.clientWidth,nextHeight=host.clientHeight;if(nextWidth!==width||nextHeight!==height){width=nextWidth;height=nextHeight;if(width&&height){renderer.setSize(width,height,false);camera.aspect=width/height;camera.position.z=orbyCameraDistance(width,height,camera.fov);camera.updateProjectionMatrix();camera.updateMatrixWorld();}}refresh();}
 const observer=new ResizeObserver(resize);observer.observe(host);
 // Compile with final lighting before the first animation frame. The fallback
 // stays visible while Three prepares shaders, using parallel compilation.
 host.dataset.renderer='preparing';resize();
 const compilation=renderer.compileAsync(scene,camera).then(()=>{if(disposed)return;prepared=true;refresh();}).catch(fail);
 const lost=event=>{event.preventDefault();fail(new Error('Character rendering is unavailable.'));};renderer.domElement.addEventListener('webglcontextlost',lost);
 const audioLevel=event=>{level=Number.isFinite(event.detail)?Math.max(0,Math.min(1,event.detail)):0;loop.invalidate();};host.addEventListener('orbit-voice-level',audioLevel);
 document.addEventListener('visibilitychange',refresh);media.addEventListener('change',refresh);
 const pointer=e=>{const r=host.getBoundingClientRect();if(r.width&&r.height){x=(e.clientX-r.left)/r.width*2-1;y=1-(e.clientY-r.top)/r.height*2;}},leave=()=>{x=0;y=0;};
 if(!gaze&&trackPointer){host.addEventListener('pointermove',pointer);host.addEventListener('pointerleave',leave);}
 function timing(){const sorted=[...timings].sort((a,b)=>a-b);return {frames:sorted.length,medianMs:sorted[Math.floor(sorted.length*.5)]||0,p95Ms:sorted[Math.floor(sorted.length*.95)]||0,over33ms:sorted.filter(v=>v>33).length};}
 return {timing,setLevel(value){level=Math.max(0,Math.min(1,value||0));loop.invalidate();},setReduced(value){reduced=value;refresh();},setState(next){if(next===state)return;state=next;host.dataset.state=next;loop.invalidate();},dispose(){disposed=true;host.removeEventListener('orbit-voice-level',audioLevel);loop.dispose();observer.disconnect();media.removeEventListener('change',refresh);document.removeEventListener('visibilitychange',refresh);host.removeEventListener('pointermove',pointer);host.removeEventListener('pointerleave',leave);renderer.domElement.removeEventListener('webglcontextlost',lost);renderer.domElement.remove();void compilation.then(()=>{rig.dispose();renderer.dispose();renderer.forceContextLoss();});}};
}
