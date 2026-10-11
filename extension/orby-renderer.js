import {Scene,PerspectiveCamera,WebGLRenderer,AmbientLight,DirectionalLight,SRGBColorSpace} from 'three';
import {createOrby} from '../shared/orby-model.mjs';
export function mountOrby(host){
 let state='attentive',time=0,last=0,frame=0,x=0,y=0,level=0,visible=!document.hidden;const timings=[];
 const media=matchMedia('(prefers-reduced-motion: reduce)'),scene=new Scene(),rig=createOrby();scene.add(rig.root);
 const camera=new PerspectiveCamera(37,1,.1,20);camera.position.set(0,.15,3.4);
 const renderer=new WebGLRenderer({alpha:true,antialias:true,powerPreference:'default'});renderer.outputColorSpace=SRGBColorSpace;renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));host.prepend(renderer.domElement);
 scene.add(new AmbientLight(0xffffff,1.1));const key=new DirectionalLight(0xffffff,2.5);key.position.set(2,3,4);scene.add(key);const fill=new DirectionalLight('#cdb9ed',2);fill.position.set(-3,1,-2);scene.add(fill);
 function render(now){frame=0;if(!visible)return;if(last){timings.push(now-last);if(timings.length>120)timings.shift();}const delta=last?Math.min((now-last)/1000,.05):.016;last=now;time+=delta;level*=Math.exp(-delta*6);rig.update(state,time,delta,{reduced:media.matches,x,y,level});renderer.render(scene,camera);if(!media.matches)frame=requestAnimationFrame(render);}
 function refresh(){cancelAnimationFrame(frame);last=0;if(visible)frame=requestAnimationFrame(render);}
 function resize(){const width=host.clientWidth,height=host.clientHeight;if(!width||!height)return;renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();refresh();}
 const observer=new ResizeObserver(resize);observer.observe(host);
 function visibility(){visible=!document.hidden;refresh();}document.addEventListener('visibilitychange',visibility);media.addEventListener('change',refresh);
 host.addEventListener('pointermove',e=>{const r=host.getBoundingClientRect();x=(e.clientX-r.left)/r.width*2-1;y=1-(e.clientY-r.top)/r.height*2;});host.addEventListener('pointerleave',()=>{x=0;y=0;});
 return {timing(){const sorted=[...timings].sort((a,b)=>a-b);return {frames:sorted.length,medianMs:sorted[Math.floor(sorted.length*.5)],p95Ms:sorted[Math.floor(sorted.length*.95)],over33ms:sorted.filter(v=>v>33).length};},setLevel(value){level=Math.max(0,Math.min(1,value||0));},setState(next){if(next===state)return;state=next;host.dataset.state=next;refresh();},dispose(){cancelAnimationFrame(frame);observer.disconnect();media.removeEventListener('change',refresh);document.removeEventListener('visibilitychange',visibility);rig.dispose();renderer.dispose();renderer.domElement.remove();}};
}
