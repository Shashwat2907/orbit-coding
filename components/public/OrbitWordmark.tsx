'use client';
import Link from 'next/link';
import {motion,useMotionValue,useReducedMotion,useSpring,useTransform,type MotionValue} from 'motion/react';

function Letter({letter,index,cursor}:{letter:string;index:number;cursor:MotionValue<number>}){
 const reduced=useReducedMotion();
 const proximity=useTransform(cursor,value=>Math.max(0,1-Math.abs(value-index)*.75));
 const intensity=useSpring(proximity,{duration:.5,bounce:0});
 const transform=useTransform(intensity,value=>`translateY(${-value*12}px) rotate(${value*(index-2)*.7}deg)`);
 return <motion.span className="wordmark-letter" style={{transform:reduced?'none':transform}}>{letter}<motion.span aria-hidden="true" className="wordmark-light" style={{opacity:intensity}}>{letter}</motion.span></motion.span>;
}
export default function OrbitWordmark(){
 const cursor=useMotionValue(-10),reduced=useReducedMotion();
 return <Link className="launch-wordmark" href="/signup" aria-label="Create your Orbit workspace" onPointerMove={event=>{if(reduced||event.pointerType!=='mouse'||!matchMedia('(hover: hover) and (pointer: fine)').matches)return;const bounds=event.currentTarget.getBoundingClientRect();cursor.set((event.clientX-bounds.left)/bounds.width*5-.5);}} onPointerLeave={()=>cursor.set(-10)}>
  <span className="wordmark-letters" aria-hidden="true">{Array.from('orbit').map((letter,i)=><Letter key={i} letter={letter} index={i} cursor={cursor}/>)}</span><span className="wordmark-arrow" aria-hidden="true">↗</span>
 </Link>;
}
