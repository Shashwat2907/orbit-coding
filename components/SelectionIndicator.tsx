'use client';
import {useLayoutEffect,useRef} from 'react';

// Keep one surface anchored in its own group. Hydration and responsive layout
// changes place it directly; only an actual selection interaction moves it.
export default function SelectionIndicator({selected,className}:{selected:string;className:string}){
 const ref=useRef<HTMLSpanElement>(null),interacted=useRef(false),positioned=useRef(false);
 useLayoutEffect(()=>{
  const marker=ref.current,group=marker?.parentElement;if(!marker||!group)return;
  let disposed=false;
  const measure=(animate=false)=>{
   if(disposed)return;
   const target=Array.from(group.querySelectorAll<HTMLButtonElement>('button[data-selection-key]')).find(button=>button.dataset.selectionKey===selected);
   if(!target||!target.offsetWidth||!target.offsetHeight){marker.style.visibility='hidden';positioned.current=false;return;}
   marker.style.transition=animate&&positioned.current&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'transform 220ms var(--ease-in-out)':'none';
   marker.style.width=target.offsetWidth+'px';marker.style.height=target.offsetHeight+'px';
   marker.style.transform=`translate3d(${target.offsetLeft}px,${target.offsetTop}px,0)`;
   marker.style.visibility='visible';
   positioned.current=true;
  };
  measure(interacted.current);interacted.current=false;
  const arm=(event:Event)=>{if(event instanceof KeyboardEvent){interacted.current=false;return;}if(event instanceof PointerEvent&&event.button!==0)return;if((event.target as Element)?.closest('button[data-selection-key]'))interacted.current=true;};
  group.addEventListener('pointerdown',arm,true);group.addEventListener('keydown',arm,true);
  let width=group.clientWidth,height=group.clientHeight;
  const observer=new ResizeObserver(()=>{if(group.clientWidth===width&&group.clientHeight===height)return;width=group.clientWidth;height=group.clientHeight;measure();});observer.observe(group);
  if(document.fonts?.status==='loading')void document.fonts.ready.then(()=>measure());
  return()=>{disposed=true;observer.disconnect();group.removeEventListener('pointerdown',arm,true);group.removeEventListener('keydown',arm,true);};
 },[selected]);
 return <span ref={ref} className={className+' anchored-selection'} aria-hidden="true" style={{visibility:'hidden'}}/>;
}
