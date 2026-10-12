'use client';
import {useId} from 'react';
import {LayoutGroup,motion,useReducedMotion} from 'motion/react';
import PlatformIcon from './PlatformIcon';
export default function PlatformFilter({value,onChange,label}:{value:string;onChange:(value:string)=>void;label:string}){
 const id=useId(),reduced=useReducedMotion();return <LayoutGroup id={"platform-"+id}><div className="platform-filter" role="group" aria-label={label}>{[['all','Together'],['leetcode','LeetCode'],['codeforces','Codeforces']].map(([p,name])=><button key={p} aria-pressed={value===p} onClick={()=>onChange(p)}>{value===p&&<motion.span className="filter-indicator" layoutId="selection" layoutDependency={value} transition={reduced?{duration:0}:{duration:.22,ease:[.77,0,.175,1]}}/>}{p!=='all'&&<span aria-hidden="true"><PlatformIcon provider={p}/></span>}<span>{name}</span></button>)}</div></LayoutGroup>;
}
