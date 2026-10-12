'use client';
import {useEffect,useRef,type RefObject} from 'react';
import {ACESFilmicToneMapping} from 'three';
import {mountOrby} from '@/shared/orby-renderer.mjs';
type Props={level?:number;state:string;reduced:boolean;interactive:boolean;gaze:RefObject<{x:number;y:number}>;onReady:()=>void;onError:()=>void};
export default function OrbyScene({state,reduced,interactive,gaze,level=0,onReady,onError}:Props){
 const host=useRef<HTMLDivElement>(null),renderer=useRef<ReturnType<typeof mountOrby>|null>(null),current=useRef({state,reduced,level,onReady,onError});
 useEffect(()=>{current.current={state,reduced,level,onReady,onError};renderer.current?.setState(state);renderer.current?.setReduced(reduced);renderer.current?.setLevel(level);},[state,reduced,level,onReady,onError]);
 useEffect(()=>{
  let first=0,second=0,disposed=false;
  first=requestAnimationFrame(()=>{second=requestAnimationFrame(()=>{
   if(disposed||!host.current)return;
   try{const p=current.current;renderer.current=mountOrby(host.current,{gaze:interactive?gaze:undefined,trackPointer:false,decayLevel:false,reduced:p.reduced,toneMapping:ACESFilmicToneMapping,onReady:()=>current.current.onReady(),onError:()=>current.current.onError()});renderer.current.setState(p.state);renderer.current.setLevel(p.level);}catch{current.current.onError();}
  });});
  return()=>{disposed=true;cancelAnimationFrame(first);cancelAnimationFrame(second);renderer.current?.dispose();renderer.current=null;};
 },[gaze,interactive]);
 return <div ref={host} className="orby-scene" aria-hidden="true"/>;
}
