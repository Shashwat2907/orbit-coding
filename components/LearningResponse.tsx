'use client';
import {useEffect,useMemo,useRef} from 'react';
import {responseHTML,revealResponse} from '@/shared/learning-response.mjs';
export default function LearningResponse({text,animate=false}:{text:string;animate?:boolean}){
 const node=useRef<HTMLDivElement>(null),html=useMemo(()=>responseHTML(text,{journalLinks:true}),[text]);
 useEffect(()=>{if(animate&&node.current)return revealResponse(node.current,{reduced:matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.motion==='off'});},[html,animate]);
 return <div ref={node} className="learning-response" dangerouslySetInnerHTML={{__html:html}}/>;
}
