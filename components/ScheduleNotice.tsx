'use client';
import {useState,useRef,useEffect} from 'react';
import {ArrowUpRight,X} from '@/components/Icons';

export default function ScheduleNotice({title,detail,action,onReview,disabled=false}:{title:string;detail:string;action:string;onReview:()=>void;disabled?:boolean}){
 const [dismissed,setDismissed]=useState(false),[leaving,setLeaving]=useState(false),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current);},[]);
 function dismiss(){setLeaving(true);timer.current=setTimeout(()=>setDismissed(true),150);}
 if(dismissed)return null;
 return <aside className="schedule-notice" data-leaving={leaving||undefined} inert={leaving}><div><strong>{title}</strong><span>{detail}</span></div><button className="text-button" disabled={disabled} onClick={onReview}>{action}<ArrowUpRight size={15}/></button><button className="icon-button" aria-label="Dismiss schedule notice" onClick={dismiss}><X size={16}/></button></aside>;
}
