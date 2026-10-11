'use client';
import {useEffect,useMemo,useRef} from 'react';
import {responseHTML,revealResponse} from '@/shared/learning-response.mjs';
export default function LearningResponse({text,animate=false,records}:{text:string;animate?:boolean;records?:{id:string;title:string}[]}){
 const node=useRef<HTMLDivElement>(null),html=useMemo(()=>responseHTML(text),[text]);
 useEffect(()=>{
  if(!records||!node.current)return;
  const titles=new Map(records.map(record=>[record.id,record.title])),walker=document.createTreeWalker(node.current,NodeFilter.SHOW_TEXT);
  const texts:Text[]=[];while(walker.nextNode())texts.push(walker.currentNode as Text);
  for(const textNode of texts){
   if(textNode.parentElement?.closest('pre,code,[data-record-chip]'))continue;
   const pattern=/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,value=textNode.textContent||'';
   if(!pattern.test(value))continue;pattern.lastIndex=0;
   const fragment=document.createDocumentFragment();let offset=0;
   for(const match of value.matchAll(pattern)){
    fragment.append(document.createTextNode(value.slice(offset,match.index)));
    const chip=document.createElement('span'),title=titles.get(match[0]);chip.className='record-reference';chip.dataset.recordChip=match[0];chip.textContent=title||match[0].slice(0,8)+'…';chip.title=title||'Record title unavailable: '+match[0];
    if(!title)chip.dataset.unknownRecord='true';fragment.append(chip);offset=match.index!+match[0].length;
   }
   fragment.append(document.createTextNode(value.slice(offset)));textNode.replaceWith(fragment);
  }
 },[html,records]);
 useEffect(()=>{if(animate&&node.current)return revealResponse(node.current,{reduced:matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.motion==='off'});},[html,animate]);
 return <div ref={node} className="learning-response" dangerouslySetInnerHTML={{__html:html}}/>;
}
