import {cubicBezier} from 'motion';
import {AdditiveBlending,BufferAttribute,BufferGeometry,Group,PerspectiveCamera,Points,ShaderMaterial,Vector3} from 'three';

const duration=5200;
const easeOut=cubicBezier(.23,1,.32,1);
const easeInOut=cubicBezier(.77,0,.175,1);
const interval=(ms:number,start:number,end:number)=>Math.max(0,Math.min(1,(ms-start)/(end-start)));

/** A single shot: the same point identities gather while the camera retreats.
 * Text animations are paused and sampled on the renderer's clock, never on
 * phase-change timers. This keeps foreground, middle and distance in sync. */
export function createArrival(hero:HTMLElement|null){
 const group=new Group(),geometry=new BufferGeometry();
 const count=2400,seeds=new Float32Array(count*3);
 for(let i=0;i<count;i++)for(let axis=0;axis<3;axis++){
  const n=Math.sin(i*127.1+axis*311.7)*43758.5453;
  seeds[i*3+axis]=n-Math.floor(n);
 }
 geometry.setAttribute('position',new BufferAttribute(seeds,3));
 const material=new ShaderMaterial({
  transparent:true,depthWrite:false,blending:AdditiveBlending,
  uniforms:{uTime:{value:0},uGather:{value:0},uOpening:{value:0},uPixelRatio:{value:1},uCenter:{value:new Vector3()}},
  vertexShader:`
   uniform float uTime,uGather,uOpening,uPixelRatio;
   uniform vec3 uCenter;
   varying float vLight,vWarm;
   void main(){
    float angle=position.x*6.2831853+uTime*(.065+position.z*.025);
    float radius=2.05+pow(position.y,2.0)*1.2;
    vec3 orbit=vec3(cos(angle)*radius,sin(angle)*radius*.3+(position.z-.5)*.55,sin(angle)*radius*.72);
    // A tilted volume, not a flat outline. The near and far arcs share space.
    orbit.xy=mat2(.94,-.342,.342,.94)*orbit.xy;
    vec3 scattered=vec3((position.x-.5)*17.,(position.y-.5)*9.,(position.z-.5)*10.);
    vec3 p=mix(scattered,orbit+uCenter,uGather);
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    float nearPoint=step(.985,position.z);
    gl_PointSize=clamp((15.+nearPoint*50.)*uPixelRatio/max(1.,-mv.z),1.,18.);
    vLight=(.15+position.y*.45)*(1.-nearPoint*.45)*(.65+uOpening*.35);
    vWarm=.25+position.z*.55;
   }`,
  fragmentShader:`
   varying float vLight,vWarm;
   void main(){
    float d=length(gl_PointCoord-.5)*2.;
    float alpha=(1.-smoothstep(.05,1.,d))*vLight;
    vec3 color=mix(vec3(.94,.95,1.),vec3(1.,.64,.32),vWarm);
    gl_FragColor=vec4(color,alpha);
   }`,
 });
 const points=new Points(geometry,material);points.frustumCulled=false;group.add(points);
 let animations:Animation[]=[];
 let setup=false,lastPhase='';
 const center=new Vector3();
 function prepareText(){
  if(setup)return;setup=true;
  const title=hero?.querySelector<HTMLElement>('.orbital-title');
  const description=hero?.querySelector<HTMLElement>('.launch-hero-description');
  const eyebrow=hero?.querySelector<HTMLElement>('.launch-hero-copy>.launch-eyebrow');
  const light=hero?.querySelector<HTMLElement>('.arrival-light');
  const animate=(node:HTMLElement|undefined|null,frames:Keyframe[],delay:number,length:number)=>{
   if(!node)return;
   const animation=node.animate(frames,{duration:length,delay,fill:'both',easing:'cubic-bezier(.23,1,.32,1)'});
   animation.pause();animation.currentTime=0;animations.push(animation);
  };
  animate(title,[{opacity:0,transform:'translate3d(0,34px,0)'},{opacity:1,transform:'translate3d(0,0,0)'}],1300,2100);
  animate(description,[{opacity:0,transform:'translate3d(0,12px,0)'},{opacity:1,transform:'translate3d(0,0,0)'}],1900,1700);
  animate(eyebrow,[{opacity:0},{opacity:1}],1600,700);
  animate(light,[{opacity:.8,transform:'translate3d(-15%,0,0) scale(1.5)'},{opacity:.35,transform:'translate3d(0,0,0) scale(1)'}],0,duration);
 }
 function frame(ms:number,time:number,width:number,height:number,camera:PerspectiveCamera,companion:Group,reduced:boolean,gaze:{x:number;y:number}){
  prepareText();
  const clock=reduced?duration:Math.min(ms,duration);
  const retreat=easeInOut(interval(clock,0,4200));
  const gather=easeInOut(interval(clock,200,3600));
  const turn=easeOut(interval(clock,400,4200));
  const phone=(hero?.clientWidth??width)<=760;
  const finalZ=phone?12:9;
  const startZ=phone?Math.min(finalZ,Math.max(8,3.9/(width/Math.max(1,height)))):4.6;
  const z=startZ+(finalZ-startZ)*retreat;
  camera.position.set(0,0,z);
  camera.lookAt(0,0,0);
  const halfHeight=Math.tan(camera.fov*Math.PI/360)*finalZ;
  const halfWidth=halfHeight*width/Math.max(1,height);
  // Projection-based positions keep the complete silhouette in its lane.
  center.set(phone?0:halfWidth*.53,phone?-halfHeight*.49:0,0);
  companion.position.copy(center).multiplyScalar(retreat);
  // A phone has stacked copy and artwork. Keep the projected character below
  // the controls for the whole shot, rather than travelling through them.
  if(phone)companion.position.y=-Math.tan(camera.fov*Math.PI/360)*z*.49;
  companion.rotation.set(.12*(1-turn),-.9*(1-turn)-.08*turn,-.13*(1-turn));
  companion.scale.setScalar(phone?.95:Math.min(1.1,halfWidth*.32/1.3));
  companion.position.x+=gaze.x*.04*retreat;
  companion.position.y+=gaze.y*.025*retreat;
  material.uniforms.uCenter.value.copy(companion.position);
  material.uniforms.uTime.value=reduced?0:time;
  material.uniforms.uGather.value=gather;
  material.uniforms.uOpening.value=Math.sin(clock/duration*Math.PI);
  material.uniforms.uPixelRatio.value=Math.min(devicePixelRatio,1.25);
  // Match the orbital cloud to the available visual lane on narrow screens.
  group.scale.setScalar(phone?.72:Math.min(1,halfWidth/4.3));
  material.uniforms.uCenter.value.divideScalar(group.scale.x);
  for(const animation of animations)animation.currentTime=clock;
  const phase=clock<1000?'depth':clock<2600?'gather':clock<4000?'reveal':'settle';
  if(phase!==lastPhase){lastPhase=phase;if(hero)hero.dataset.arrival=phase;}
  if(hero)hero.dataset.arrivalProgress=String(Math.floor(clock/duration*100));
  return Math.sin(clock/duration*Math.PI);
 }
 function dispose(){for(const animation of animations)animation.cancel();animations=[];geometry.dispose();material.dispose();}
 return {group,frame,dispose};
}
