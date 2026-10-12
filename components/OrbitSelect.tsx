'use client';
import {Children,isValidElement,useEffect,useRef,useState} from 'react';
import type {ReactNode,ChangeEvent} from 'react';
import {Select} from '@base-ui/react/select';
import {Combobox} from '@base-ui/react/combobox';
import {Check,ChevronDown,Search} from '@/components/Icons';

type Props={value:string;onChange:(event:ChangeEvent<HTMLSelectElement>)=>void;children:ReactNode;disabled?:boolean;'aria-label'?:string;name?:string;className?:string};
/** One visual control; library primitives own focus, typeahead and keyboard selection. */
export default function OrbitSelect({value,onChange,children,disabled,'aria-label':label='Choose an option',name,className}:Props){
 const ref=useRef<HTMLButtonElement>(null),[container,setContainer]=useState<HTMLElement|null>(null);
 useEffect(()=>{setContainer(ref.current?.closest('dialog')||document.body);},[]);
 const options:{value:string;label:string}[]=[];
 function collect(nodes:ReactNode){Children.forEach(nodes,node=>{if(!isValidElement<{value?:string;children?:ReactNode}>(node))return;if(node.type==='option'){const text=Children.toArray(node.props.children).join('');options.push({value:String(node.props.value??text),label:text});}else collect(node.props.children);});}collect(children);
 const update=(next:string|null)=>{if(next!==null)onChange({target:{value:next}} as ChangeEvent<HTMLSelectElement>);};
 if(options.length>8)return <Combobox.Root items={options.map(o=>o.value)} value={value} onValueChange={update} itemToStringLabel={v=>options.find(o=>o.value===v)?.label||v} disabled={disabled} name={name} autoHighlight>
  <Combobox.Trigger ref={ref} className={'orbit-select-trigger '+(className||'')} aria-label={label}><span>{options.find(o=>o.value===value)?.label||value}</span><ChevronDown size={15}/></Combobox.Trigger>
  <Combobox.Portal container={container}><Combobox.Positioner sideOffset={6} align="start" className="orbit-select-positioner"><Combobox.Popup className="orbit-select-popup"><div className="orbit-option-search"><Search size={15}/><Combobox.Input aria-label={'Filter '+label.toLowerCase()} placeholder={'Find '+label.toLowerCase()+'…'}/></div><Combobox.Empty className="orbit-select-empty">No matching options</Combobox.Empty><Combobox.List className="orbit-option-list">{(item:string)=><Combobox.Item key={item} value={item} className="orbit-option"><span>{options.find(o=>o.value===item)?.label}</span><Combobox.ItemIndicator><Check size={15}/></Combobox.ItemIndicator></Combobox.Item>}</Combobox.List></Combobox.Popup></Combobox.Positioner></Combobox.Portal>
 </Combobox.Root>;
 return <Select.Root value={value} onValueChange={update} items={options} disabled={disabled} name={name} modal={false}>
  <Select.Trigger ref={ref} className={'orbit-select-trigger '+(className||'')} aria-label={label}><Select.Value/><Select.Icon><ChevronDown size={15}/></Select.Icon></Select.Trigger>
  <Select.Portal container={container}><Select.Positioner sideOffset={6} align="start" alignItemWithTrigger={false} className="orbit-select-positioner"><Select.Popup className="orbit-select-popup"><Select.List className="orbit-option-list">{options.map(o=><Select.Item key={o.value} value={o.value} className="orbit-option"><Select.ItemText>{o.label}</Select.ItemText><Select.ItemIndicator><Check size={15}/></Select.ItemIndicator></Select.Item>)}</Select.List></Select.Popup></Select.Positioner></Select.Portal>
 </Select.Root>;
}
