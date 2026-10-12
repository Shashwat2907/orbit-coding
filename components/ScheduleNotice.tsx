'use client';
import {useState} from 'react';
import {ArrowUpRight,X} from '@/components/Icons';

export default function ScheduleNotice({title,detail,action,onReview,disabled=false}:{title:string;detail:string;action:string;onReview:()=>void;disabled?:boolean}){
 const [dismissed,setDismissed]=useState(false);
 if(dismissed)return null;
 return <aside className="schedule-notice"><div><strong>{title}</strong><span>{detail}</span></div><button className="text-button" disabled={disabled} onClick={onReview}>{action}<ArrowUpRight size={15}/></button><button className="icon-button" aria-label="Dismiss schedule notice" onClick={()=>setDismissed(true)}><X size={16}/></button></aside>;
}
