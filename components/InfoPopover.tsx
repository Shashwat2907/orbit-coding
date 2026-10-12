'use client';
import {useCallback,useState,type ReactNode} from 'react';
import {Info} from '@/components/Icons';
import {Popover,PopoverTrigger,PopoverContent} from './ui/popover';

export default function InfoPopover({label,children}:{label:string;children:ReactNode}){
 const [container,setContainer]=useState<HTMLElement|null>(null);
 const anchor=useCallback((node:HTMLButtonElement|null)=>{if(node)setContainer(node.closest('dialog'));},[]);
 return <Popover><PopoverTrigger asChild><button ref={anchor} className="info-trigger" aria-label={label}><Info size={16} absoluteStrokeWidth/></button></PopoverTrigger><PopoverContent container={container} className="info-popover" align="end"><strong>{label}</strong><div>{children}</div></PopoverContent></Popover>;
}
