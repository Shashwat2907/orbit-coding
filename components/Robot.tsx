'use client';
import {useEffect,useId,useRef} from 'react';
import {companionSvg} from '@/shared/companion.mjs';
export default function Robot({state='idle',className=''}:{state?:string;className?:string}) {
 const ref=useRef<HTMLSpanElement>(null),id=useId();
 useEffect(()=>{const el=ref.current;if(!el)return;const observer=new IntersectionObserver(([entry])=>el.dataset.visible=entry.isIntersecting?'yes':'no');observer.observe(el);const visibility=()=>el.dataset.pageVisible=document.hidden?'no':'yes';visibility();document.addEventListener('visibilitychange',visibility);return()=>{observer.disconnect();document.removeEventListener('visibilitychange',visibility);};},[]);
 return <span ref={ref} className={'robot abstract-companion '+className} data-state={state} onPointerMove={e=>{if(e.pointerType==='touch'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;const box=e.currentTarget.getBoundingClientRect();e.currentTarget.style.setProperty('--turn-x',((e.clientY-box.top)/box.height-.5)*-14+'deg');e.currentTarget.style.setProperty('--turn-y',((e.clientX-box.left)/box.width-.5)*18+'deg');}} onPointerLeave={e=>{e.currentTarget.style.setProperty('--turn-x','0deg');e.currentTarget.style.setProperty('--turn-y','0deg');}} dangerouslySetInnerHTML={{__html:companionSvg(state,id)}}/>;
}
