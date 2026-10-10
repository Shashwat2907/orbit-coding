'use client';
import {useEffect,useRef} from 'react';
// Update only two paint variables, once per frame; never rerender app state.
export default function useMaterial<T extends HTMLElement>(){
 const ref=useRef<T>(null);
 useEffect(()=>{const el=ref.current;if(!el)return;const media=matchMedia('(prefers-reduced-motion: reduce)'),pointer=matchMedia('(pointer: fine)');let frame=0;
 const move=(e:PointerEvent)=>{if(media.matches||!pointer.matches)return;cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{const r=el.getBoundingClientRect();el.style.setProperty('--light-x',((e.clientX-r.left)/r.width*100)+'%');el.style.setProperty('--light-y',((e.clientY-r.top)/r.height*100)+'%');});};
 const leave=()=>{cancelAnimationFrame(frame);el.style.removeProperty('--light-x');el.style.removeProperty('--light-y');};el.addEventListener('pointermove',move);el.addEventListener('pointerleave',leave);return()=>{cancelAnimationFrame(frame);el.removeEventListener('pointermove',move);el.removeEventListener('pointerleave',leave);};},[]);return ref;
}
