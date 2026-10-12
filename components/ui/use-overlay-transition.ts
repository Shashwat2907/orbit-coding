'use client';
import {useEffect,useRef,useState} from 'react';
/** Keeps an uncontrolled overlay present during its reversible closing transition. */
export function useOverlayTransition({open,defaultOpen=false,onOpenChange}:{open?:boolean;defaultOpen?:boolean;onOpenChange?:(open:boolean)=>void},duration:number){
 const [localOpen,setOpen]=useState(defaultOpen),[leaving,setLeaving]=useState(false),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current);},[]);
 function change(next:boolean){
  if(timer.current)clearTimeout(timer.current);
  onOpenChange?.(next);
  if(open!==undefined)return;
  if(next){setLeaving(false);setOpen(true);}else{setLeaving(true);timer.current=setTimeout(()=>{setOpen(false);setLeaving(false);},duration);}
 }
 return {open:open??localOpen,leaving,onOpenChange:change};
}
