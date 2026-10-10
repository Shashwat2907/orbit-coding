'use client';
import {useEffect,useRef} from 'react';
// Move a small composited highlight, once per frame; never rerender app state.
export default function useMaterial<T extends HTMLElement>(){
 const ref=useRef<T>(null);
 useEffect(()=>{const el=ref.current;if(!el)return;const media=matchMedia('(prefers-reduced-motion: reduce)'),pointer=matchMedia('(pointer: fine)');let frame=0;
 const move=(e:PointerEvent)=>{if(media.matches||!pointer.matches)return;cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{const r=el.getBoundingClientRect();el.style.setProperty('--spot-x',(e.clientX-r.left-70)+'px');el.style.setProperty('--spot-y',(e.clientY-r.top-70)+'px');});};
 const leave=()=>{cancelAnimationFrame(frame);el.style.removeProperty('--spot-x');el.style.removeProperty('--spot-y');};el.addEventListener('pointermove',move);el.addEventListener('pointerleave',leave);return()=>{cancelAnimationFrame(frame);el.removeEventListener('pointermove',move);el.removeEventListener('pointerleave',leave);};},[]);return ref;
}
