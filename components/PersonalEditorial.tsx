'use client';
import {useEffect,useState} from 'react';
import {FileText,Pencil,Check,RotateCcw} from '@/components/Icons';
import type {Attempt,Problem,Workspace} from '@/lib/domain/types';
import {editorialText} from '@/lib/domain/editorial';
import LearningResponse from './LearningResponse';
type Props={attempt?:Attempt;problem:Problem;analysis?:{payload:{attemptId:string};status:string;error?:string}[];busy:boolean;onDirty:(dirty:boolean)=>void;mutate:(path:string,payload:Record<string,unknown>,method?:string)=>Promise<Workspace|null|undefined>};
export default function PersonalEditorial({attempt,problem,analysis,busy,onDirty,mutate}:Props){
 const generated=attempt?editorialText(attempt):'',edit=attempt?problem.editorialEdits?.[attempt.id]:undefined;
 const [draft,setDraft]=useState(edit?.text??generated),[saved,setSaved]=useState(edit?.text??generated),[version,setVersion]=useState(edit?.version||0),[editing,setEditing]=useState(false),[error,setError]=useState('');
 const dirty=draft!==saved;
 useEffect(()=>{onDirty(dirty);},[dirty,onDirty]);
 useEffect(()=>{if(!dirty){setDraft(edit?.text??generated);setSaved(edit?.text??generated);setVersion(edit?.version||0);}},[attempt?.id,generated,edit?.version]);
 async function save(){if(!attempt)return;setError('');const result=await mutate('tracker',{id:problem.id,editorial:{attemptId:attempt.id,text:draft,expectedVersion:version}},'PATCH');if(result){setSaved(draft);setVersion(result.problems.find(p=>p.id===problem.id)?.editorialEdits?.[attempt.id]?.version||version+1);onDirty(false);}else setError('Your draft remains here. Resolve the save error before closing.');}
 if(!attempt?.review&&!edit){const job=analysis?.find(j=>j.payload.attemptId===attempt?.id&&j.status!=='done');return <div className="journal-empty"><FileText size={28}/><h3>{job?'Your editorial is queued.':'Your solution is the starting point.'}</h3><p>{job?.error||'Captured source is reviewed automatically. Your editorial connects intuition, C++ implementations and a dry run to your own attempts.'}</p><p className="quiet-note">Missing source stays visible. Tracking continues when the free analysis budget is exhausted.</p></div>;}
 return <div className="personal-editorial"><header className="editorial-toolbar"><div><span className="eyebrow">Your solution notebook · C++</span><p className="quiet-note">{edit?'Your saved edition':'Automatically drafted from captured source'} · reference code is unexecuted</p></div><button className="button secondary" aria-pressed={editing} onClick={()=>setEditing(!editing)}><Pencil size={15}/>{editing?'Preview':'Edit editorial'}</button>{editing&&<button className="button primary" disabled={busy||!dirty} onClick={save}><Check size={15}/>Save editorial</button>}</header>
 {(attempt?.review?.schemaVersion||0)<2&&<p className="editorial-generation-status" role="status">C++ implementations and intuition are being added automatically to this earlier review. {analysis?.find(j=>j.payload.attemptId===attempt?.id&&j.status!=='done')?.error||'Your saved edits are preserved.'}</p>}
 {error&&<p className="alert" role="alert">{error}</p>}
 {editing?<label className="editorial-editor">Your editable editorial <small>Markdown, maths, and fenced C++ blocks are supported.</small><textarea className="code-input" aria-label="Editorial draft" value={draft} onChange={e=>setDraft(e.target.value)} rows={24} maxLength={60000}/></label>:<LearningResponse text={draft}/>}
 <footer className="editorial-save-bar"><span role="status">{dirty?'Unsaved editorial edits':edit?'Your edition is saved':'Generated draft'}</span>{editing&&<button className="text-button" disabled={busy||draft===generated} onClick={()=>setDraft(generated)}><RotateCcw size={14}/>Use generated draft</button>}{!editing&&<button className="button primary" disabled={busy||!dirty} onClick={save}><Check size={15}/>Save editorial</button>}</footer>
 </div>;
}
