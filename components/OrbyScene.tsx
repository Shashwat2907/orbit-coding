'use client';
import {Canvas,useFrame} from '@react-three/fiber';
import {useEffect,useMemo,type RefObject} from 'react';
import {SRGBColorSpace} from 'three';
import {createOrby} from '@/shared/orby-model.mjs';
type Props={level?:number;state:string;reduced:boolean;interactive:boolean;gaze:RefObject<{x:number;y:number}>};
function Character({state,reduced,interactive,gaze,level}:Props){
 const rig=useMemo(()=>createOrby(),[]);
 useEffect(()=>()=>rig.dispose(),[rig]);
 useFrame(({clock},delta)=>rig.update(state,clock.elapsedTime,delta,{reduced,level,x:interactive?gaze.current.x:0,y:interactive?gaze.current.y:0}));
 return <primitive object={rig.root} dispose={null}/>;
}
export default function OrbyScene(props:Props){
 return <Canvas frameloop={props.reduced?'demand':'always'} dpr={[1,1.25]} camera={{position:[0,.15,3.4],fov:37}} gl={{alpha:true,antialias:true,powerPreference:'default'}} onCreated={({gl})=>{gl.outputColorSpace=SRGBColorSpace;}} aria-hidden="true"><ambientLight intensity={1.1}/><directionalLight position={[2,3,4]} intensity={2.5}/><directionalLight position={[-3,1,-2]} intensity={2} onUpdate={light=>light.color.set(getComputedStyle(document.documentElement).getPropertyValue('--orby-light').trim())}/><Character {...props}/></Canvas>;
}
