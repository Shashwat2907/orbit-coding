'use client';
import {useEffect,useState} from 'react';
import {Bookmark,Plus} from 'lucide-react';
import type {Problem,RevisionList,Workspace} from '@/lib/domain/types';
import {listMembership} from '@/lib/domain/revision-lists';
import {problemIdentity} from '@/lib/domain/problem-history';
type Props={problem:Problem;lists:RevisionList[];busy:boolean;mutate:(path:string,payload:Record<string,unknown>,method?:string)=>Promise<Workspace|null|undefined>;onDirty?:(value:boolean)=>void;expanded?:boolean;manage?:(id:string)=>void};
export default function ProblemBookmarks({problem,lists,busy,mutate,onDirty,expanded=false,manage}:Props){
 const [name,setName]=useState(''),[error,setError]=useState('');const active=lists.filter(l=>!l.archivedAt),saved=listMembership(lists,problem);
 useEffect(()=>{onDirty?.(Boolean(name.trim()));},[name,onDirty]);
 return <details className="problem-bookmarks" open={expanded||undefined}><summary><Bookmark size={15}/>{saved.length?`Saved in ${saved.length} revision ${saved.length===1?'list':'lists'}`:'Save to a revision list'}</summary><div>
  <p className="quiet-note">A bookmark keeps the problem handy. It does not change your solve record or schedule a task.</p>
  <div className="bookmark-list-options">{active.map(list=>{const member=saved.some(l=>l.id===list.id);return <div key={list.id}><label><input type="checkbox" checked={member} disabled={busy} onChange={async()=>{setError('');const selected=member?list.items.find(i=>i.identity===problemIdentity(problem.url)):undefined;
    if(!await mutate('revision-lists',{action:member?'remove':'add',id:list.id,expectedVersion:list.version,...(member?{itemId:selected?.id}:{problemId:problem.id})}))setError('The list could not save. Check for changes on another device and retry.');}}/><span>{list.name}<small>{list.items.length} saved</small></span></label>{manage&&<button className="text-button" type="button" onClick={()=>manage(list.id)}>View list</button>}</div>;})}</div>
  {!active.length&&<p className="quiet-note">Create your first list, for example “DP recall” or “Interview revisit”.</p>}
  <div className="bookmark-create"><label htmlFor={'list-name-'+problem.id}>New list<input id={'list-name-'+problem.id} maxLength={80} value={name} onChange={e=>setName(e.target.value)} placeholder="Name your revision list"/></label><button className="button secondary" type="button" disabled={busy||!name.trim()} onClick={async()=>{setError('');if(await mutate('revision-lists',{action:'create',name,problemId:problem.id}))setName('');else setError('The list could not be created. Its name may already exist; your draft is preserved.');}}><Plus size={15}/>Create & save here</button></div>
  {error&&<p className="command-error" role="alert">{error}</p>}
 </div></details>;
}
