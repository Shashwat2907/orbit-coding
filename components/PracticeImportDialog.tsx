'use client';
import {useRef,useState} from 'react';
import type {Workspace} from '@/lib/domain/types';
import {practiceImportMaxChars,previewPracticeImport} from '@/lib/domain/practice-import';
import Dialog from './Dialog';

type Props={
 workspace:Workspace;busy:boolean;close:()=>void;onImported:(id:string)=>void;
 mutate:(path:string,payload:Record<string,unknown>)=>Promise<Workspace|null|undefined>;
};
type Preview=ReturnType<typeof previewPracticeImport>&{revision:number};

export default function PracticeImportDialog({workspace,busy,close,onImported,mutate}:Props){
 const [name,setName]=useState(''),[text,setText]=useState(''),[preview,setPreview]=useState<Preview|null>(null);
 const [error,setError]=useState(''),[fileName,setFileName]=useState(''),[reading,setReading]=useState(false),[confirmClose,setConfirmClose]=useState(false);
 const [importId,setImportId]=useState<string|null>(null);
 const fileRead=useRef(0),submitLock=useRef(false);
 const outdated=preview!==null&&preview.revision!==workspace.revision;
 const dirty=Boolean(text||name);
 const existing=importId&&workspace.revisionLists?.some(list=>list.id===importId&&list.practiceImport);
 async function chooseFile(file:File|undefined){
  if(!file)return;
  const current=++fileRead.current;
  setError('');setReading(false);
  if(file.size>practiceImportMaxChars){setError('This file is too large. Split it into smaller lists.');return;}
  setReading(true);
  try{
   const value=await file.text();
   if(current!==fileRead.current)return;
   if(value.includes('\0'))throw new Error('Export the sheet as CSV or paste its link column.');
   setText(value);setFileName(file.name);setPreview(null);setImportId(null);
  }catch(error){if(current===fileRead.current)setError(error instanceof Error?error.message:'Could not read this file.');}
  finally{if(current===fileRead.current)setReading(false);}
 }
 function showPreview(){
  try{
   setPreview({...previewPracticeImport(text,workspace.problems),revision:workspace.revision});
   setError('');
  }catch(error){setPreview(null);setError(error instanceof Error?error.message:'Could not preview the links.');}
 }
 async function save(){
  if(!preview?.entries.length||outdated||!name.trim()||busy||submitLock.current)return;
  const id=importId??crypto.randomUUID();
  submitLock.current=true;setImportId(id);setError('');
  try{
   const result=await mutate('practice-import',{action:'apply',id,name,expectedRevision:preview.revision,
    entries:preview.entries.map(({url,title,note})=>({url,title,note}))});
   if(result?.revisionLists?.some(list=>list.id===id)){onImported(id);return;}
   setError('The import could not be confirmed. Check the preview and list name before trying again.');
  }finally{submitLock.current=false;}
 }
 const skipped=preview?.skipped||[];
 return <Dialog title="Import practice list" onClose={close} beforeClose={()=>{
  if(busy)return false;
  if(!dirty||existing)return true;
  setConfirmClose(true);return false;
 }}>
  <div className="practice-import-form">
   {confirmClose&&<div className="unsaved-note-guard" role="alert">
    <p>Discard this import draft?</p>
    <button className="button secondary" onClick={()=>setConfirmClose(false)}>Keep editing</button>
    <button className="button secondary" onClick={close}>Discard draft</button>
   </div>}
   <label>List name<input value={name} maxLength={80} onChange={event=>{setName(event.target.value);setError('');}} disabled={busy}/></label>
   <label>Problem links or spreadsheet cells<textarea rows={6} placeholder="https://leetcode.com/problems/two-sum/" value={text}
    onChange={event=>{++fileRead.current;setReading(false);setText(event.target.value);setPreview(null);setFileName('');setImportId(null);setError('');}} disabled={busy}/></label>
   <p className="quiet-note">Paste LeetCode or Codeforces links, or choose a CSV or TSV file. Up to 200 problems per list.</p>
   <label>Choose a CSV, TSV or text file<input type="file" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
    onChange={event=>{void chooseFile(event.target.files?.[0]);event.target.value='';}} disabled={busy}/></label>
   {fileName&&<p className="quiet-note">{fileName}</p>}
   <div className="practice-actions">
    <button type="button" className="button secondary" onClick={showPreview} disabled={!text.trim()||busy||reading}>{preview?'Refresh preview':'Preview import'}</button>
   </div>
   {existing&&<button type="button" className="button secondary" onClick={()=>onImported(importId!)}>Open imported list</button>}
   {error&&<p className="command-error" role="alert">{error}</p>}
   {preview&&<section className="practice-import-preview" aria-label="Import preview">
    <h3>{preview.entries.length} {preview.entries.length===1?'problem':'problems'} ready{skipped.length?' · '+skipped.length+' rows skipped':''}</h3>
    {outdated&&<p className="quiet-note" role="status">Your workspace changed. Refresh the preview before importing.</p>}
    {!!preview.entries.length&&<button type="button" className="button primary" onClick={()=>void save()} disabled={busy||outdated||!name.trim()}>Import {preview.entries.length} {preview.entries.length===1?'problem':'problems'}</button>}
    {preview.entries.length>0?<ol className="practice-import-rows">{preview.entries.map(item=><li key={item.identity}>
     <span>{item.displayTitle}{item.note&&<small>{item.note}</small>}</span>
     <small>{item.tracked?'Already tracked':'New to Tracker'}</small>
    </li>)}</ol>:<p className="quiet-note">Add a column with a header like “Problem URL”, or paste one link per line.</p>}
    {!!skipped.length&&<details><summary>See skipped rows</summary><ul className="practice-import-rows">{skipped.slice(0,50).map(row=><li key={row.row}>Row {row.row} · {row.reason}</li>)}</ul>{skipped.length>50&&<p className="quiet-note">Showing the first 50 skipped rows.</p>}</details>}
    {!!preview.entries.length&&<p className="quiet-note">Imported problems are available for practice. You can choose which ones to schedule for revision.</p>}
   </section>}
  </div>
 </Dialog>;
}
