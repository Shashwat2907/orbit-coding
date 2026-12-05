'use client';
import {useEffect,useRef,type RefObject} from 'react';
import type {MotionValue} from 'motion/react';
import {Scene,PerspectiveCamera,WebGLRenderer,Group,AmbientLight,DirectionalLight,ACESFilmicToneMapping,SRGBColorSpace,MathUtils} from 'three';
import {createOrby} from '@/shared/orby-model.mjs';
import {orbyLoop} from '@/shared/orby-loop.mjs';
import {createArrival} from './ArrivalChoreography';

type Props={cinematic?:boolean;progress?:MotionValue<number>;gaze:RefObject<{x:number;y:number}>;active:boolean;reduced:boolean;greeting:boolean;onReady:()=>void;onError:()=>void};
/** One isolated marketing scene; the in-product character renderer is unchanged. */
export default function OrbitSpaceScene(props:Props){
 const host=useRef<HTMLDivElement>(null),current=useRef(props),controls=useRef<{refresh:()=>void}|null>(null);
 useEffect(()=>{current.current=props;controls.current?.refresh();},[props]);
 useEffect(()=>{
  const node=host.current;if(!node)return;
  let disposed=false,prepared=false,shown=false,width=0,height=0,sweep=0,lookX=0,lookY=0,cameraTrace='';
  const scene=new Scene(),camera=new PerspectiveCamera(37,1,.1,60),system=new Group();scene.add(system);
  const rig=createOrby();rig.root.scale.setScalar(1.22);const companion=new Group();companion.add(rig.root);system.add(companion);
  const hero=node.closest<HTMLElement>('.orbital-hero');
  const arrival=current.current.cinematic?createArrival(hero):null;
  if(arrival)scene.add(arrival.group);
  let introElapsed=0;
  scene.add(new AmbientLight('#fff3e5',1.6));const key=new DirectionalLight('#fff9ef',3);key.position.set(2,3,5);scene.add(key);const edge=new DirectionalLight('#e7b084',2.8);edge.position.set(-3,1,-2);scene.add(edge);const fill=new DirectionalLight('#e3e6ed',1.4);fill.position.set(3,-2,2);scene.add(fill);
  let renderer:WebGLRenderer;
  try{renderer=new WebGLRenderer({alpha:true,antialias:true,powerPreference:'default'});}catch{current.current.onError();arrival?.dispose();rig.dispose();return;}
  renderer.outputColorSpace=SRGBColorSpace;renderer.toneMapping=ACESFilmicToneMapping;renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));node.appendChild(renderer.domElement);
  const loop=orbyLoop((time:number,delta:number,elapsed:number)=>{
   const p=current.current,reduced=p.reduced,target=reduced?0:Math.max(0,Math.min(1,p.progress?.get()||0));
   const blend=reduced?1:1-Math.exp(-Math.min(delta,.05)*10);sweep=MathUtils.lerp(sweep,target,blend);lookX=MathUtils.lerp(lookX,reduced?0:p.gaze.current.x,blend);lookY=MathUtils.lerp(lookY,reduced?0:p.gaze.current.y,blend);
   introElapsed=reduced?Math.max(5.2,introElapsed):introElapsed+elapsed;
   if(arrival){
    const illumination=arrival.frame(introElapsed*1000,introElapsed,width,height,camera,companion,reduced,{x:lookX,y:lookY});
    edge.intensity=2.8+illumination*1.4;
   }else{
    camera.position.set(sweep*1.8+lookX*.25,.2+sweep*.75-lookY*.18,Math.max(8.2,8.2/Math.max(camera.aspect,.65))-sweep*1.2);camera.lookAt(0,0,0);
    system.rotation.set(lookY*.04,lookX*.08+sweep*.18,-.08+sweep*.12);
   }
   rig.update(p.greeting?'greeting':'attentive',time,delta,{reduced,x:lookX,y:-lookY,level:0});renderer.render(scene,camera);
   if(!shown){shown=true;node.dataset.renderer='ready';p.onReady();}
   const trace=sweep.toFixed(2);if(trace!==cameraTrace){cameraTrace=trace;node.dataset.cameraProgress=trace;}
  },{onError:()=>{node.dataset.renderer='error';current.current.onError();}});
  function refresh(){loop.setContinuous(!current.current.reduced);loop.setActive(prepared&&current.current.active&&!document.hidden&&width>0&&height>0);loop.invalidate();node!.dataset.rendering=String(prepared&&current.current.active&&!document.hidden);}
  function resize(){if(!node)return;width=node.clientWidth;height=node.clientHeight;if(width&&height){renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();}refresh();}
  const observer=new ResizeObserver(resize);observer.observe(node);document.addEventListener('visibilitychange',refresh);
  const lost=(event:Event)=>{event.preventDefault();loop.setActive(false);current.current.onError();};renderer.domElement.addEventListener('webglcontextlost',lost);
  const compilation=renderer.compileAsync(scene,camera).then(()=>{if(!disposed){prepared=true;resize();}}).catch(()=>{if(!disposed)current.current.onError();});
  node.dataset.renderer='preparing';resize();
  const unsubscribe=current.current.progress?.on('change',()=>{if(!current.current.reduced)loop.invalidate();});
  function dispose(){disposed=true;loop.dispose();unsubscribe?.();observer.disconnect();document.removeEventListener('visibilitychange',refresh);renderer.domElement.removeEventListener('webglcontextlost',lost);renderer.domElement.remove();arrival?.dispose();void compilation.finally(()=>{rig.dispose();renderer.dispose();renderer.forceContextLoss();});}
  controls.current={refresh};return()=>{controls.current=null;dispose();};
 },[]);
 return <div ref={host} className="orbit-space-renderer" aria-hidden="true"/>;
}
