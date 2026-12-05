'use client';
import {useEffect,useRef,useState} from 'react';
import type {MotionValue} from 'motion/react';
import Scene from './OrbitSpaceScene';
export default function OrbitSpace({progress,compact=false,eager=false,cinematic=false}:{progress?:MotionValue<number>;compact?:boolean;eager?:boolean;cinematic?:boolean}){
 const greetTimer=useRef<ReturnType<typeof setTimeout>|null>(null),[greeting,setGreeting]=useState(false);
 useEffect(()=>()=>{if(greetTimer.current)clearTimeout(greetTimer.current);},[]);
 const host=useRef<HTMLDivElement>(null),gaze=useRef({x:0,y:0}),[mounted,setMounted]=useState(eager),[active,setActive]=useState(eager),[ready,setReady]=useState(false),[failed,setFailed]=useState(false),[reduced,setReduced]=useState<boolean|null>(null);
 useEffect(()=>{const node=host.current;if(!node)return;const media=matchMedia('(prefers-reduced-motion: reduce)'),update=()=>setReduced(media.matches);update();media.addEventListener('change',update);const observer=new IntersectionObserver(([entry])=>{setActive(entry.isIntersecting);if(entry.isIntersecting)setMounted(true);},{rootMargin:'80px'});observer.observe(node);return()=>{observer.disconnect();media.removeEventListener('change',update);};},[]);
 return <div ref={host} className={'orbit-space'+(compact?' orbit-space-compact':'')} data-ready={ready&&!failed} data-active={active} onPointerMove={event=>{if(reduced||event.pointerType!=='mouse')return;const r=event.currentTarget.getBoundingClientRect();gaze.current={x:((event.clientX-r.left)/r.width-.5)*2,y:((event.clientY-r.top)/r.height-.5)*2};}} onPointerLeave={()=>{gaze.current={x:0,y:0};}}>

  {mounted&&reduced!==null&&!failed&&<Scene cinematic={cinematic} progress={progress} gaze={gaze} active={active} reduced={reduced} greeting={greeting} onReady={()=>setReady(true)} onError={()=>{setFailed(true);const hero=host.current?.closest<HTMLElement>('.launch-hero');if(hero)hero.dataset.arrival='fallback';}}/>}
  {!compact&&<button type="button" className="orbit-space-greet" disabled={!ready||failed} aria-label="Say hello to Orby" onClick={()=>{setGreeting(true);if(greetTimer.current)clearTimeout(greetTimer.current);greetTimer.current=setTimeout(()=>setGreeting(false),2000);}}><span className="sr-only">Say hello to Orby</span></button>}
 </div>;
}
