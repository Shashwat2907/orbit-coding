'use client';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {ExternalLink} from 'lucide-react';
import type {Workspace} from '@/lib/domain/types';
import {handleProvider,providerHandle} from '@/lib/domain/provider-handle';
import Dialog from './Dialog';
import {forgetGeminiSession,useGeminiSession,verifyGeminiSession} from '@/lib/client/gemini-session';

type Props={provider:string;s:Workspace;busy:boolean;mutate:(path:string,payload:Record<string,unknown>,method?:string)=>Promise<Workspace|null>;onClose:()=>void};
type Health={credentialStorageReady:boolean};
const fields:Record<string,string[]>={codeforces:['CODEFORCES_API_KEY','CODEFORCES_API_SECRET'],icloud:['ICLOUD_USERNAME','ICLOUD_APP_PASSWORD']};
const labels:Record<string,string>={CODEFORCES_API_KEY:'Codeforces API key (your account)',CODEFORCES_API_SECRET:'Codeforces API secret',ICLOUD_USERNAME:'Apple account email',ICLOUD_APP_PASSWORD:'App-specific password'};
function choices(data:unknown,key:string,field:'name'|'url'):{name:string;url:string}[]{
 if(!data||typeof data!=='object')return [];
 const list=(data as Record<string,unknown>)[key];
 return Array.isArray(list)?list.filter((row):row is {name:string;url:string}=>!!row&&typeof row==='object'&&typeof row.name==='string'&&typeof row[field]==='string'):[];
}

// The parent keys this component by provider. Unsaved secrets stay only in this
// open form; an old save must not close a later form or discard later typing.
export default function ConnectionDialog({provider,s,busy,mutate,onClose}:Props){
 const connection=s.connections.find(c=>c.id===provider),label=provider==='gemini'?'Orby intelligence':connection?.label||provider;
 const [handle,setHandle]=useState(handleProvider(provider)?s.identity?.handles[provider]||'':undefined),[credentials,setCredentials]=useState<Record<string,string>>({});
 const gemini=provider==='gemini',keyReady=useGeminiSession();
 const [key,setKey]=useState('');
 const verification=useRef<AbortController|null>(null);
 const [pending,setPending]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [healthRetry,setHealthRetry]=useState(0),[health,setHealth]=useState<{request:number;value?:Health;failed?:boolean}|null>(null);
 const mounted=useRef(false),running=useRef(false),edits=useRef(0);
 useLayoutEffect(()=>{mounted.current=true;return()=>{mounted.current=false;verification.current?.abort();};},[]);
 useEffect(()=>{
  if(gemini)return;
  const controller=new AbortController();let active=true;
  const finish=(value?:Health)=>{if(active&&!controller.signal.aborted)setHealth({request:healthRetry,value,failed:!value});};
  const timeout=setTimeout(()=>{finish();controller.abort();},15000);
  fetch('/api/integrations',{signal:controller.signal}).then(async response=>{
   const value:unknown=await response.json();
   if(!response.ok||!value||typeof value!=='object'||!('credentialStorageReady'in value)||typeof value.credentialStorageReady!=='boolean')throw Error('Status unavailable');
   finish({credentialStorageReady:value.credentialStorageReady});
  }).catch(()=>finish()).finally(()=>clearTimeout(timeout));
  return()=>{active=false;clearTimeout(timeout);controller.abort();};
 },[gemini,healthRetry]);
 const handleValid=handle===undefined||providerHandle.safeParse(handle).success,disabled=busy||pending;
 async function run(path:string,payload:Record<string,unknown>,method='POST',closeWhenSaved=false){
  if(running.current||busy)return;
  running.current=true;const submittedEdits=edits.current;setPending(true);setError('');setMessage('');
  try{
   const result=await mutate(path,payload,method);if(!mounted.current)return;
   if(!result){setError('This update could not be confirmed. Your entries are still here. Try again.');return;}
   const saved=result.connections.find(c=>c.id===provider);
   if(path==='integrations'&&saved?.status==='error'){setError(saved.message||'Connection needs attention. Check your entries and try again.');return;}
   if(path==='integrations'&&!saved){setError('Connection status could not be confirmed. Your entries are still here.');return;}
   if(closeWhenSaved&&submittedEdits===edits.current){onClose();return;}
   setMessage(closeWhenSaved?'Earlier values saved. Your latest changes have not been saved yet.':'Update saved.');
   if(path==='integrations')setHealthRetry(value=>value+1);
  }catch{if(mounted.current)setError('This update could not be confirmed. Your entries are still here. Try again.');}
  finally{running.current=false;if(mounted.current)setPending(false);}
 }
 async function verify(){
  const proposed=key.trim();
  if(!proposed||running.current||busy)return;
  const controller=new AbortController();
  verification.current=controller;running.current=true;setPending(true);setError('');setMessage('');
  const submittedEdits=edits.current;
  const timer=setTimeout(()=>controller.abort(),15000);
  try{
   const activate=await verifyGeminiSession(proposed,s.revision,controller.signal);
   if(!mounted.current||controller.signal.aborted)return;
   if(submittedEdits!==edits.current){setMessage('Your key entry changed. Verify the current entry.');return;}
   if(!activate()){setKey('');setMessage('Session changed. Enter your key again.');return;}
   setKey('');setMessage('Key verified for this session.');
  }catch(e){if(mounted.current)setError(controller.signal.aborted?'Key verification timed out. Try again.':e instanceof Error?e.message:'Key verification failed.');}
  finally{clearTimeout(timer);running.current=false;verification.current=null;if(mounted.current)setPending(false);}
 }
 if(gemini)return <Dialog title="Orby intelligence" onClose={onClose}><div className="connection-form">
  <p className="credential-readiness" role="status">{keyReady?'Key active for this session':'No session key'}</p>
  <label className="credential-field">Gemini API key<input type="password" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={500} value={key} onChange={e=>{edits.current++;setKey(e.target.value);}}/></label>
  <p className="quiet-note">Orbit uses the key for your requests and clears it when you reload or leave. Enter it again in another tab or device.</p>
  <label className="toggle"><input type="checkbox" disabled={disabled} checked={s.settings.aiConsent} onChange={e=>{if(!e.target.checked)forgetGeminiSession();void run('workspace',{settings:{aiConsent:e.target.checked}},'PATCH');}}/>Enable coaching under this provider policy</label>
  <p className="quiet-note">Gemini receives your question and relevant context, which can include summaries of your saved attempts. Google can use content submitted on unpaid plans to improve its products.</p>
  <a className="text-button" href="https://aistudio.google.com/docs/terms" target="_blank" rel="noreferrer">Read provider policy<ExternalLink size={14}/></a>
  <div className="connection-form-feedback" aria-busy={pending}>{error?<p role="alert">{error}</p>:pending?<p role="status">Checking your settings…</p>:message?<p role="status">{message}</p>:null}</div>
  <div className="dialog-actions">
   {keyReady&&<button type="button" className="button secondary" disabled={disabled} onClick={()=>{forgetGeminiSession();setKey('');setError('');setMessage('Key cleared.');}}>Forget key</button>}
   <button type="button" className="button primary" disabled={disabled||!key.trim()} onClick={()=>void verify()}>{pending?'Checking…':'Verify for this session'}</button>
  </div>
 </div></Dialog>;
 const healthLoading=health?.request!==healthRetry;
 return <Dialog title={'Connect '+label} onClose={onClose}><div className="connection-form">
  <div className="connection-readiness">{healthLoading?<p className="quiet-note" role="status">Checking encrypted storage…</p>:health?.failed?<><p className="quiet-note" role="status">Connection status could not load.</p><button type="button" className="button secondary" disabled={disabled} onClick={()=>setHealthRetry(value=>value+1)}>Retry status</button></>:<p className="credential-readiness" role="status">{health?.value?.credentialStorageReady?'Encrypted storage ready':'Encrypted storage unavailable'}</p>}</div>
  <p className="quiet-note">Credentials are encrypted on the server and never returned to the browser or included in exports.</p>
  {handle!==undefined&&<><label className="credential-field" htmlFor="platform-handle">{label} username<input id="platform-handle" name="platform-handle" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={100} aria-describedby="platform-handle-help" aria-invalid={!!handle&&!handleValid} value={handle} onChange={e=>{edits.current++;setHandle(e.target.value);}}/></label><p id="platform-handle-help" className="quiet-note">{handle&&!handleValid?'Use your username, without a profile URL or spaces.':'Use your public username. A password is not needed to refresh public activity.'}</p></>}
  {(fields[provider]||[]).map(key=><label className="credential-field" key={key}>{labels[key]}<input autoComplete="off" type={key==='ICLOUD_USERNAME'?'email':'password'} maxLength={12000} value={credentials[key]||''} onChange={e=>{edits.current++;setCredentials(previous=>({...previous,[key]:e.target.value}));}}/></label>)}
  {!!fields[provider]?.length&&<p className="quiet-note">Leave a field blank to keep its saved value. Entries stay here if saving fails and are cleared when you close this form.</p>}
  {provider==='icloud'&&choices(connection?.data,'calendars','url').map(calendar=><label className="toggle" key={calendar.url}><input type="checkbox" disabled={disabled} checked={s.settings.calendars.includes(calendar.url)} onChange={e=>void run('workspace',{settings:{calendars:e.target.checked?[...s.settings.calendars,calendar.url]:s.settings.calendars.filter(url=>url!==calendar.url)}},'PATCH')}/>{calendar.name}</label>)}
  {['leetcode','codeforces'].includes(provider)&&<p className="quiet-note">Install the extension to capture your own submission code and editor activity. Public refreshes cannot provide full attempt history.</p>}
  <div className="connection-form-feedback" aria-busy={pending}>{error?<p role="alert">{error}</p>:pending?<p role="status">Saving and checking this connection…</p>:message?<p role="status">{message}</p>:connection?.status==='error'?<p role="alert">{connection.message}</p>:null}</div>
  <div className="dialog-actions">{handle===undefined&&<button type="button" className="button secondary" disabled={disabled} onClick={()=>void run('integrations',{provider,action:'refresh'})}>Verify connection</button>}{(handle!==undefined||Object.values(credentials).some(value=>value.length>0))&&<button type="button" className="button primary" disabled={disabled||!handleValid} onClick={()=>void run('integrations',{provider,action:'configure',credentials:{...credentials},...(handle!==undefined?{handle}:{})},'POST',true)}>{pending?'Saving…':handle===undefined?'Save securely':'Save & verify'}</button>}</div>
 </div></Dialog>;
}
