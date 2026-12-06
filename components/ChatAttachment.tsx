'use client';
import {useEffect,useState} from 'react';
import type {AttachmentInfo} from '@/lib/domain/chat-attachment';
import {readAttachment,removeAttachment} from '@/lib/client/chat-attachments';

export function AttachmentPreview({blob,name,compact=false}:{blob:Blob;name:string;compact?:boolean}){
 const [url,setUrl]=useState('');
 useEffect(()=>{
  const url=URL.createObjectURL(blob);
  setUrl(url);
  return()=>URL.revokeObjectURL(url);
 },[blob]);
 return url?<div className="room-file-preview">
  {blob.type.startsWith('image/')&&<img src={url} alt={'Preview of '+name}/>}
  {!compact&&<a className="room-link" href={url} download={name}>Download file</a>}
 </div>:null;
}

export function SavedAttachment({owner,file}:{owner?:string;file:AttachmentInfo}){
 const [open,setOpen]=useState(false),[blob,setBlob]=useState<Blob>(),[status,setStatus]=useState('');
 useEffect(()=>{
  if(!owner||!open)return;
  let current=true;
  setStatus('Loading local copy…');
  readAttachment(owner,file.id).then(value=>{
   if(!current)return;
   setBlob(value);
   setStatus(value?'':'File unavailable on this device.');
  }).catch(()=>{if(current)setStatus('Couldn’t read this device’s copy.');});
  return()=>{current=false;};
 },[owner,file.id,open]);
 async function remove(){
  if(!owner)return;
  try{
   await removeAttachment(owner,file.id);
   setBlob(undefined);
   setStatus('Local copy removed.');
  }catch{setStatus('Couldn’t remove the local copy.');}
 }
 return <details className="room-saved-excerpt" onToggle={event=>setOpen(event.currentTarget.open)}>
  <summary>{file.name}</summary>
  {blob&&open&&<><AttachmentPreview blob={blob} name={file.name}/><button className="room-link" type="button" onClick={()=>void remove()}>Remove local copy</button></>}
  {open&&<p role="status">{owner?status:'File unavailable on this device.'}</p>}
 </details>;
}
