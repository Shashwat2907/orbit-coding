'use client';
import {useState} from 'react';
import Dialog from './Dialog';
import OrbitSelect from './OrbitSelect';
import {newResourceSchema} from '@/lib/domain/resource-learning';
import type {Workspace} from '@/lib/domain/types';
type Props={busy:boolean;close:()=>void;open:(kind:string,id:string)=>void;mutate:(path:string,payload:Record<string,unknown>,method?:string)=>Promise<Workspace|null>};
export default function TrackerAddResource({busy,close,open,mutate}:Props){
 const [title,setTitle]=useState(''),[url,setUrl]=useState(''),[kind,setKind]=useState('article'),[track,setTrack]=useState('dsa'),[topic,setTopic]=useState(''),[notes,setNotes]=useState(''),[error,setError]=useState(''),[existing,setExisting]=useState(''),[confirmClose,setConfirmClose]=useState(false);
 const dirty=Boolean(title||url||topic||notes||kind!=='article'||track!=='dsa');
 return <Dialog title="Save a learning resource" onClose={close} beforeClose={()=>{if(dirty){setConfirmClose(true);return false;}return true;}}><form className="tracker-add-form" onSubmit={async e=>{e.preventDefault();setError('');setExisting('');const checked=newResourceSchema.safeParse({title,url,kind,track,topic,notes});if(!checked.success){setError(checked.error.issues.map(i=>i.message).join(' '));return;}const result=await mutate('resources',checked.data) as (Workspace&{resourceId:string;alreadySaved:boolean})|null;if(!result){setError('Unable to save. Your draft is still here; you can retry.');return;}if(result.alreadySaved){setExisting(result.resourceId);return;}close();open('task',result.resourceId);}}>
 <p className="quiet-note">Save an article, video or course. Organize lessons after saving. No date, time estimate or coding solve is added.</p>
 {confirmClose&&<div className="unsaved-note-guard" role="alert"><p>Your resource has not been saved.</p><button type="button" className="button secondary" onClick={()=>setConfirmClose(false)}>Keep editing</button><button type="button" className="button secondary" onClick={close}>Discard draft</button></div>}
 <label>Title<input required autoFocus maxLength={200} value={title} onChange={e=>setTitle(e.target.value)}/></label><label>Resource link<input required type="url" maxLength={2000} placeholder="https://…" value={url} onChange={e=>{setUrl(e.target.value);setExisting('');}}/></label>
 <label>Type<OrbitSelect aria-label="New resource type" value={kind} onChange={e=>setKind(e.target.value)}><option value="article">Article / theory</option><option value="video">Video / lesson</option><option value="course">Course</option></OrbitSelect></label><label>Track<OrbitSelect aria-label="New resource track" value={track} onChange={e=>setTrack(e.target.value)}><option value="dsa">DSA</option><option value="web">Development</option></OrbitSelect></label>
 <label>Topic <span>Optional</span><input maxLength={200} value={topic} onChange={e=>setTopic(e.target.value)}/></label><label>Your notes <span>Optional</span><textarea rows={3} maxLength={10000} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
 {error&&<p className="command-error" role="alert">{error}</p>}{existing&&<div role="status"><p>This exact source link is already saved. Its notes and learning sequence are unchanged.</p><button type="button" className="button secondary" onClick={()=>{close();open('task',existing);}}>Open saved resource</button></div>}
 <div className="dialog-actions"><button className="button primary" type="submit" disabled={busy||!title.trim()||!url.trim()||Boolean(existing)}>{busy?'Saving…':'Save resource'}</button></div>
 </form></Dialog>;
}
