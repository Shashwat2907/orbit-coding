'use client';
import {Canvas, useFrame} from '@react-three/fiber';
import {useMemo, useRef} from 'react';
import {Shape, ExtrudeGeometry, Group, Mesh, MathUtils, SRGBColorSpace} from 'three';
import {orbyPose} from '@/shared/orby-character.mjs';

function roundedSlab(width: number, height: number, depth: number, radius: number) {
  const s = new Shape(), x = -width / 2, y = -height / 2;
  s.moveTo(x + radius, y); s.lineTo(x + width - radius, y);
  s.quadraticCurveTo(x + width, y, x + width, y + radius); s.lineTo(x + width, y + height - radius);
  s.quadraticCurveTo(x + width, y + height, x + width - radius, y + height); s.lineTo(x + radius, y + height);
  s.quadraticCurveTo(x, y + height, x, y + height - radius); s.lineTo(x, y + radius);
  s.quadraticCurveTo(x, y, x + radius, y);
  const geometry = new ExtrudeGeometry(s, {depth, bevelEnabled:true, bevelSegments:3, steps:1, bevelSize:.04, bevelThickness:.04, curveSegments:12});
  geometry.translate(0, 0, -depth / 2); geometry.computeVertexNormals();
  return geometry;
}

function Character({state, reduced, interactive}: {state:string; reduced:boolean; interactive:boolean}) {
  const root = useRef<Group>(null!), left = useRef<Group>(null!), right = useRef<Group>(null!), eyes = useRef<Group>(null!), feeler = useRef<Group>(null!), mouth = useRef<Mesh>(null!);
  const body = useMemo(() => roundedSlab(1.45, 1.15, .52, .38), []);
  const face = useMemo(() => roundedSlab(1.04, .64, .08, .2), []);
  const pose = orbyPose(state);
  useFrame(({clock, pointer}, delta) => {
    const t = clock.elapsedTime, blend = reduced ? 1 : 1 - Math.exp(-Math.min(delta, .05) * 9);
    const celebrate = !reduced && state === 'celebrating' ? Math.max(0, Math.sin(t * 5)) * .09 : 0;
    root.current.rotation.z = MathUtils.lerp(root.current.rotation.z, pose.tilt, blend);
    root.current.rotation.y = MathUtils.lerp(root.current.rotation.y, interactive ? pointer.x * .18 : -.1, blend);
    root.current.position.y = MathUtils.lerp(root.current.position.y, reduced ? 0 : Math.sin(t * 1.4) * .025 + celebrate, blend);
    left.current.rotation.z = MathUtils.lerp(left.current.rotation.z, -pose.arm, blend);
    right.current.rotation.z = MathUtils.lerp(right.current.rotation.z, pose.arm, blend);
    eyes.current.scale.y = MathUtils.lerp(eyes.current.scale.y, pose.eye, blend);
    feeler.current.rotation.z = MathUtils.lerp(feeler.current.rotation.z, pose.antenna, blend);
    mouth.current.scale.y = MathUtils.lerp(mouth.current.scale.y, pose.mouth === 0 ? .12 : pose.mouth * 10, blend);
  });
  return <group ref={root} rotation={[.05, -.12, 0]}>
    <mesh geometry={body}><meshStandardMaterial color="#d9d7ee" roughness={.29} metalness={.12}/></mesh>
    <mesh geometry={body} position={[0,0,-.18]} scale={[1.04,1.015,.62]}><meshStandardMaterial color="#9e91c1" roughness={.45}/></mesh>
    <mesh geometry={face} position={[0,.06,.32]}><meshStandardMaterial color="#34313f" roughness={.6}/></mesh>
    <group ref={eyes} position={[0,.12,.405]}>
      {[-.24,.24].map(x=><mesh key={x} position={[x,0,0]} scale={[1,2.6,1]}><sphereGeometry args={[.043,12,10]}/><meshStandardMaterial color="#eee7ff" emissive="#d8cbff" emissiveIntensity={.7}/></mesh>)}
    </group>
    <mesh ref={mouth} position={[0,-.115,.412]} rotation={[0,0,Math.PI]}><torusGeometry args={[.095,.012,6,14,Math.PI]}/><meshStandardMaterial color="#ddd4f5"/></mesh>
    <group ref={feeler} position={[.42,.49,-.04]} rotation={[0,0,.2]}>
      <mesh position={[0,.14,0]}><capsuleGeometry args={[.033,.23,4,8]}/><meshStandardMaterial color="#aea1ce"/></mesh>
      <mesh position={[0,.29,0]} scale={[1.5,1,1]}><sphereGeometry args={[.068,12,10]}/><meshStandardMaterial color="#baadd8" roughness={.28}/></mesh>
    </group>
    <mesh position={[-.47,.6,-.03]} rotation={[0,0,.45]}><capsuleGeometry args={[.05,.15,4,8]}/><meshStandardMaterial color="#b6abd2"/></mesh>
    {([-1,1] as const).map(side=><group key={side} ref={side===-1?left:right} position={[side*.72,-.1,0]}>
      <mesh position={[side*.1,-.12,0]} rotation={[0,0,side*.6]}><capsuleGeometry args={[.075,.23,4,10]}/><meshStandardMaterial color="#b1a5cd"/></mesh>
      <mesh position={[side*.2,-.25,.05]} scale={[1,.8,1]}><sphereGeometry args={[.13,16,12]}/><meshStandardMaterial color="#e0dded" roughness={.35}/></mesh>
    </group>)}
    {[-.3,.3].map(x=><mesh key={x} position={[x,-.64,.06]} scale={[1.25,.65,1.6]}><sphereGeometry args={[.15,16,10]}/><meshStandardMaterial color="#afa3c9" roughness={.4}/></mesh>)}
  </group>;
}

export default function OrbyScene(props: {state:string; reduced:boolean; interactive:boolean}) {
  return <Canvas frameloop={props.reduced?'demand':'always'} dpr={[1,1.5]} camera={{position:[0,.15,3.4],fov:37}} gl={{alpha:true,antialias:true,powerPreference:'low-power'}} onCreated={({gl})=>{gl.outputColorSpace=SRGBColorSpace;}} aria-hidden="true">
    <ambientLight intensity={1.1}/><directionalLight position={[2,3,4]} intensity={2.5}/><directionalLight position={[-3,1,-2]} intensity={2} color="#cdb9ed"/>
    <Character {...props}/>
  </Canvas>;
}
