'use client';
import PlatformIcon from './PlatformIcon';
export default function PlatformFilter({value,onChange,label}:{value:string;onChange:(value:string)=>void;label:string}){
 return <div className="platform-filter" role="group" aria-label={label}>{[['all','Together'],['leetcode','LeetCode'],['codeforces','Codeforces']].map(([p,name])=><button key={p} aria-pressed={value===p} onClick={()=>onChange(p)}>{value===p&&<span className="filter-indicator"/>}{p!=='all'&&<span aria-hidden="true"><PlatformIcon provider={p}/></span>}<span>{name}</span></button>)}</div>;
}
