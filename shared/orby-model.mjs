import {Shape,ExtrudeGeometry,Group,Mesh,MeshStandardMaterial,SphereGeometry,CapsuleGeometry,TorusGeometry,TubeGeometry,QuadraticBezierCurve3,Vector3,MathUtils} from 'three';
import {orbyMotion} from './orby-motion.mjs';
function slab(width,height,depth,radius){
 const s=new Shape(),x=-width/2,y=-height/2;
 s.moveTo(x+radius,y);s.lineTo(x+width-radius,y);s.quadraticCurveTo(x+width,y,x+width,y+radius);s.lineTo(x+width,y+height-radius);s.quadraticCurveTo(x+width,y+height,x+width-radius,y+height);s.lineTo(x+radius,y+height);s.quadraticCurveTo(x,y+height,x,y+height-radius);s.lineTo(x,y+radius);s.quadraticCurveTo(x,y,x+radius,y);
 const g=new ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.04,bevelThickness:.04,curveSegments:12});g.translate(0,0,-depth/2);g.computeVertexNormals();return g;
}
export function createOrby(){
 const root=new Group();root.rotation.x=.05;
 const porcelain=new MeshStandardMaterial({color:'#dedbeb',roughness:.32,metalness:.12}),violet=new MeshStandardMaterial({color:'#a597c2',roughness:.42}),dark=new MeshStandardMaterial({color:'#34313f',roughness:.6}),glow=new MeshStandardMaterial({color:'#eee7ff',emissive:'#d8cbff',emissiveIntensity:.7});
 function mesh(g,m,parent=root,pos=[0,0,0],scale=[1,1,1]){const o=new Mesh(g,m);o.position.set(...pos);o.scale.set(...scale);parent.add(o);return o;}
 const shell=slab(1.45,1.15,.52,.38);
 mesh(shell,porcelain);mesh(shell,violet,root,[0,0,-.18],[1.04,1.015,.62]);mesh(slab(1.04,.64,.08,.2),dark,root,[0,.06,.32]);
 const eyes=new Group();eyes.position.set(0,.12,.405);root.add(eyes);
 [-.24,.24].forEach(x=>mesh(new SphereGeometry(.043,12,10),glow,eyes,[x,0,0],[1,2.6,1]));
 const mouth=mesh(new TorusGeometry(.095,.012,6,14,Math.PI),glow,root,[0,-.115,.412]);mouth.rotation.z=Math.PI;
 // A curved upper lip and smiling lower lip articulate separately. Keeping the
 // width stable avoids the former expanding oval. Geometry is built only once.
 const talkMouth=new Group();talkMouth.name='orby-speech-lips';talkMouth.position.set(0,-.115,.414);root.add(talkMouth);talkMouth.visible=false;
 function lip(center){return new TubeGeometry(new QuadraticBezierCurve3(new Vector3(-.092,0,0),new Vector3(0,center,0),new Vector3(.092,0,0)),16,.011,6,false);}
 const upperLip=mesh(lip(.014),glow,talkMouth),lowerLip=mesh(lip(-.045),glow,talkMouth);upperLip.name='speech-upper-lip';lowerLip.name='speech-lower-lip';
 const teethMaterial=glow.clone();teethMaterial.transparent=true;teethMaterial.opacity=0;const teeth=mesh(new CapsuleGeometry(.007,.10,4,8),teethMaterial,talkMouth,[0,-.006,.002]);teeth.rotation.z=Math.PI/2;teeth.name='speech-teeth';
 const feeler=new Group();feeler.position.set(.42,.49,-.04);root.add(feeler);
 mesh(new CapsuleGeometry(.033,.23,4,8),violet,feeler,[0,.14,0]);mesh(new SphereGeometry(.068,12,10),violet,feeler,[0,.29,0],[1.5,1,1]);
 mesh(new CapsuleGeometry(.05,.15,4,8),violet,root,[-.47,.6,-.03]).rotation.z=.45;
 const arms=[-1,1].map(side=>{const a=new Group();a.position.set(side*.72,-.1,0);root.add(a);mesh(new CapsuleGeometry(.075,.23,4,10),violet,a,[side*.1,-.12,0]).rotation.z=side*.6;mesh(new SphereGeometry(.13,16,12),porcelain,a,[side*.2,-.25,.05],[1,.8,1]);return a;});
 const feet=[-.3,.3].map(x=>mesh(new SphereGeometry(.15,16,10),violet,root,[x,-.64,.06],[1.25,.65,1.6]));
 function update(state,time,delta,options){const p=orbyMotion(state,time,options),blend=options?.reduced?1:1-Math.exp(-Math.min(delta,.05)*12);function to(o,key,value){o[key]=MathUtils.lerp(o[key],value,blend);}
  mouth.visible=state!=='speaking';talkMouth.visible=state==='speaking';to(lowerLip.position,'y',-Math.min(.04,p.mouth));to(lowerLip.scale,'y',Math.max(.18,Math.min(1,p.mouth*25)));to(upperLip.scale,'y',Math.max(.4,Math.min(1,p.mouth*20)));to(talkMouth.rotation,'z',p.tilt*.12);to(teethMaterial,'opacity',Math.max(0,Math.min(.85,(p.mouth-.005)*30)));
  to(root.rotation,'z',p.tilt);to(root.rotation,'y',p.turn);to(root.position,'y',p.lift);to(arms[0].rotation,'z',p.left);to(arms[1].rotation,'z',p.right);to(eyes.scale,'y',p.eye);to(eyes.position,'x',p.eyeX);to(eyes.position,'y',.12+p.eyeY);to(feeler.rotation,'z',p.antenna);to(mouth.scale,'y',p.mouth===0?.12:p.mouth*10);feet.forEach((f,i)=>to(f.rotation,'x',p.feet*(i?-1:1)));
 }
 function dispose(){const gs=new Set(),ms=new Set();root.traverse(o=>{if(o.isMesh){gs.add(o.geometry);ms.add(o.material);}});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());}
 return {root,update,dispose};
}
