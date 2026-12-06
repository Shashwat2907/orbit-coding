'use client';
import {useEffect,useRef,useState} from 'react';
import type {Session,Task,Workspace} from '@/lib/domain/types';
import Dialog from './Dialog';
import OrbitSelect from './OrbitSelect';
import SessionClock from './SessionClock';

type Props={session:Session;task:Task;busy:boolean;close:()=>void;saved:()=>void;mutate:(path:string,payload:Record<string,unknown>)=>Promise<Workspace|null>};
export default function FinishEarlierSession({session,task,busy,close,saved,mutate}:Props){
 const [reflection,setReflection]=useState(''),[assistance,setAssistance]=useState('Unknown');
 const [minutes,setMinutes]=useState(''),[error,setError]=useState('');
 const submitting=useRef(false),failure=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{if(!busy&&error)failure.current?.focus();},[busy,error]);
 return <Dialog title="Finish earlier session" onClose={close} beforeClose={()=>!busy}>
  <form className="tracker-add-form" onSubmit={async event=>{
   event.preventDefault();
   if(submitting.current||busy||session.endedAt)return;
   submitting.current=true;setError('');
   try{
    const result=await mutate('sessions',{action:'finish',sessionId:session.id,reflection:reflection.trim(),assistance,
     ...(minutes===''?{}:{actualMinutes:Number(minutes)})});
    if(result)saved();
    else setError('Could not confirm the save. Your reflection is still here. Try again.');
   }finally{submitting.current=false;}
  }}>
   <p><strong>{task.title}</strong> · {session.endedAt?'Already finished':session.resumedAt?'Timer running':'Timer paused'}</p>
   {!session.endedAt?<><SessionClock session={session}/><p className="quiet-note">Save the session’s time and reflection before starting another focus timer.</p>
    <label>Recorded minutes <span>Optional</span><input type="number" min={0} max={720} step={1} value={minutes} disabled={busy} onChange={event=>setMinutes(event.target.value)} aria-describedby="finish-earlier-minutes-hint"/></label>
    <p id="finish-earlier-minutes-hint" className="quiet-note">Leave blank to use the timer’s elapsed time.</p>
    <label>Closing reflection <span>Optional</span><textarea maxLength={4000} rows={3} value={reflection} disabled={busy} onChange={event=>setReflection(event.target.value)}/></label>
    <label>Assistance used<OrbitSelect aria-label="Assistance used" value={assistance} disabled={busy} onChange={event=>setAssistance(event.target.value)}>
     <option>Unknown</option><option>Independent</option><option>Assisted</option>
    </OrbitSelect></label>
   </>:<p role="status">This session has already been saved. {reflection&&'Your unsent reflection is below.'}</p>}
   {session.endedAt&&reflection&&<p className="archived-note">{reflection}</p>}
   {error&&<p ref={failure} tabIndex={-1} role="alert" className="command-error">{error}</p>}
   <div className="dialog-actions">
    <button type="button" className="button secondary" disabled={busy} onClick={close}>{session.endedAt?'Close':'Cancel'}</button>
    {!session.endedAt&&<button type="submit" className="button primary" disabled={busy}>{busy?'Saving…':'Finish session'}</button>}
   </div>
  </form>
 </Dialog>;
}
