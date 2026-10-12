'use client';
import {useEffect,useRef} from 'react';
// Move a small composited highlight, once per frame; never rerender app state.
export default function useMaterial<T extends HTMLElement>(){
 const ref=useRef<T>(null);
 useEffect(()=>{
  const el=ref.current,highlight=el?.querySelector<HTMLElement>('.material-highlight');if(!el||!highlight)return;
  const media=matchMedia('(prefers-reduced-motion: reduce)'),pointer=matchMedia('(pointer: fine)');
  let frame=0,bounds:DOMRect|null=null,x=0,y=0;
  const invalidate=()=>{bounds=null;};
  const move=(e:PointerEvent)=>{
   if(media.matches||!pointer.matches)return;
   x=e.clientX;y=e.clientY;
   if(frame)return;
   frame=requestAnimationFrame(()=>{frame=0;bounds??=el.getBoundingClientRect();highlight.style.transform=`translate(${x-bounds.left-70}px,${y-bounds.top-70}px)`;});
  };
  const leave=()=>{cancelAnimationFrame(frame);frame=0;bounds=null;highlight.style.transform='translate(-140px,-140px)';};
  el.addEventListener('pointermove',move);el.addEventListener('pointerleave',leave);
  window.addEventListener('resize',invalidate);window.addEventListener('scroll',invalidate,true);
  media.addEventListener('change',leave);pointer.addEventListener('change',leave);
  const observer=new ResizeObserver(invalidate);observer.observe(el);
  return()=>{leave();observer.disconnect();el.removeEventListener('pointermove',move);el.removeEventListener('pointerleave',leave);window.removeEventListener('resize',invalidate);window.removeEventListener('scroll',invalidate,true);media.removeEventListener('change',leave);pointer.removeEventListener('change',leave);};
 },[]);return ref;
}
