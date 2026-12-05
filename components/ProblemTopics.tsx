'use client';
import {useEffect,useState} from 'react';
import {RefreshCw} from 'lucide-react';
import type {Problem,Workspace} from '@/lib/domain/types';
type Props={problem:Problem;busy:boolean;mutate:(path:string,payload:Record<string,unknown>,method?:string)=>Promise<Workspace|null|undefined>;onDirty:(dirty:boolean)=>void;onRefresh:()=>void};
export default function ProblemTopics({problem:p,busy,mutate,onDirty,onRefresh}:Props){
 const [text,setText]=useState((p.personalTopics||[]).join(', ')),[saved,setSaved]=useState(p.personalTopics||[]),[error,setError]=useState(''),[observedTopics,setObservedTopics]=useState(JSON.stringify(p.personalTopics||[]));
 const topics=text.split(',').map(t=>t.trim()).filter(Boolean),dirty=JSON.stringify(topics)!==JSON.stringify(saved);
 // Adopt newer saved topics only while the local form is clean. A background
 // refresh must not erase an unfinished edit or replace its conflict baseline.
 const incomingTopics=JSON.stringify(p.personalTopics||[]);
 if(incomingTopics!==observedTopics){setObservedTopics(incomingTopics);if(!dirty){setSaved(p.personalTopics||[]);setText((p.personalTopics||[]).join(', '));}}
 useEffect(()=>{onDirty(dirty);},[dirty,onDirty]);
 return <details className="problem-topic-editor"><summary>Topics & platform details</summary><div>
  <p><strong>Platform topics</strong><span>{p.platformTags?.length?p.platformTags.join(' · '):p.platformMetadata?.status==='ready'?'No topics returned by the platform.':p.platformMetadata?.error||'Topics are queued for automatic refresh.'}</span></p>
  {p.platformMetadata?.status==='unavailable'&&<p className="quiet-note" role="status">{p.platformMetadata.error} Saved platform tags remain visible.</p>}
  {p.topic&&<p><strong>Imported topics</strong><span>{p.topic}</span></p>}
  <button className="text-button" type="button" disabled={busy} onClick={async()=>{setError('');if(await mutate('tracker',{action:'refresh_metadata',ids:[p.id]}))onRefresh();else setError('Platform refresh could not save. Your topics are preserved.');}}><RefreshCw size={14}/>Refresh platform topics</button>
  <label htmlFor={'personal-topics-'+p.id}>Your topics <small>Comma separated · kept when platform data refreshes</small><input id={'personal-topics-'+p.id} maxLength={1800} value={text} onChange={e=>setText(e.target.value)} placeholder="For example, Boundary cases, Revisit"/></label>
  {error&&<p className="command-error" role="alert">{error}</p>}
  <div className="note-footer"><span role="status">{dirty?'Unsaved topic edits':'Your topics are saved'}</span><button type="button" className="button secondary" disabled={busy||!dirty} onClick={async()=>{setError('');if(topics.length>30||topics.some(t=>t.length>60)){setError('Use at most 30 topics of up to 60 characters each.');return;}const result=await mutate('tracker',{id:p.id,personalTopics:topics,expectedTopics:saved},'PATCH');if(!result){setError('Topics could not save. Your draft is preserved; check for changes on another device.');return;}const stored=result.problems.find(row=>row.id===p.id)?.personalTopics||[];setSaved(stored);setText(stored.join(', '));onRefresh();}}>Save your topics</button></div>
 </div></details>;
}
