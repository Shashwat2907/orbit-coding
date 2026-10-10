'use client';
import {useEffect,useRef,useState} from 'react';
import {ArrowUpRight,ArrowUp,Check,Mic,Search,X} from 'lucide-react';
import type {Task,Workspace} from '@/lib/domain/types';
import {commandText,resolveCommand,type CommandMode} from '@/lib/domain/command-intent';
import {search as searchWorkspace} from '@/lib/domain/search';
import Dialog from './Dialog';
import Orby from './Orby';
import LearningResponse from './LearningResponse';

type Props={s:Workspace;context?:Task;initialMode:CommandMode;initialText?:string;close:()=>void;open:(kind:string,id:string)=>void;mutate:(path:string,payload:Record<string,unknown>,method?:string)=>Promise<Workspace|null>;configure:(draft:string)=>void;propose:()=>void};
export default function CommandWorkspace({s,context,initialMode,initialText='',close,open,mutate,configure,propose}:Props){
 const [query,setQuery]=useState(initialText),[force,setForce]=useState<CommandMode|null>(initialMode==='find'?null:initialMode),[cursor,setCursor]=useState(0),[remote,setRemote]=useState<ReturnType<typeof searchWorkspace>|null>(null),[searchState,setSearchState]=useState<'pending'|'ready'|'failed'>('pending'),[sending,setSending]=useState(false),[error,setError]=useState(''),[recording,setRecording]=useState(false),[confirmSolution,setConfirmSolution]=useState(false),[intent,setIntent]=useState('discuss'),[includeContext,setIncludeContext]=useState(true),[discard,setDiscard]=useState(false),[incoming,setIncoming]=useState(''),[showHistory,setShowHistory]=useState(false);
 const input=useRef<HTMLTextAreaElement>(null),recognition=useRef<any>(null),resultList=useRef<HTMLDivElement>(null),previousInitial=useRef(initialText),openedAt=useRef(new Date().toISOString());
 const text=commandText(query),results=remote??searchWorkspace(s,text);
 const exact=results.some(r=>r.id.toLowerCase()===text.toLowerCase()||r.title.toLowerCase()===text.toLowerCase());
 const mode=force||resolveCommand(query,exact,results.length,searchState);
 const connection=s.connections.find(c=>c.id==='gemini'),configured=Boolean(s.settings.aiConsent&&connection?.lastSync&&connection.status!=='error');
 const messages=s.messages.filter(m=>!includeContext||!context||m.taskId===context.id).slice(-8),last=messages.at(-1),job=s.jobs.find(j=>j.kind==='coaching'&&j.payload.userMessageId===last?.id);
 const characterState=recording?'listening':sending?'thinking':error||connection?.status==='error'?'uncertain':last?.pending&&!text?'resting':last?.role==='assistant'?'helping':'attentive';
 useEffect(()=>{input.current?.focus();void import('./OrbyScene');},[]);
 useEffect(()=>()=>recognition.current?.stop(),[]);
 useEffect(()=>{if(initialText===previousInitial.current)return;const old=previousInitial.current;previousInitial.current=initialText;if(!initialText)return;if(query&&query!==old)setIncoming(initialText);else{setQuery(initialText);setForce('ask');}},[initialText,query]);
 useEffect(()=>{resultList.current?.querySelector('[aria-current="true"]')?.scrollIntoView({block:'nearest',behavior:'instant'});},[cursor]);
 useEffect(()=>{
  setCursor(0);setRemote(null);setSearchState('pending');if(!text){setSearchState('ready');return;}
  const controller=new AbortController();
  const timer=setTimeout(async()=>{try{const r=await fetch('/api/search?q='+encodeURIComponent(text),{signal:controller.signal});if(!r.ok)throw new Error();setRemote(await r.json());setSearchState('ready');}catch{if(!controller.signal.aborted)setSearchState('failed');}},220);
  return()=>{clearTimeout(timer);controller.abort();};
 },[text]);
 function change(value:string){setQuery(value);setForce(null);setSearchState('pending');setConfirmSolution(false);setError('');}
 async function send(confirmed=false){
  if(!text||sending)return;
  if(mode==='find'){const record=results[cursor];if(record)open(record.kind,record.id);return;}
  if(mode==='do')return;
  if(intent==='solution'&&!confirmed){setConfirmSolution(true);return;}
  setSending(true);setError('');
  try{const result=await mutate('coach',{requestId:crypto.randomUUID(),text,intent,taskId:includeContext?context?.id:undefined,fullSolution:intent==='solution'});
   if(result){setQuery('');setForce('ask');setConfirmSolution(false);}else setError('Your question could not be saved. Your draft is still here.');
  }finally{setSending(false);}
 }
 function dictate(){
  if(recording){recognition.current?.stop();return;}
  const w=window as any,Speech=w.SpeechRecognition||w.webkitSpeechRecognition;
  if(!Speech){setError('Use keyboard dictation on this device. Your transcript stays editable.');return;}
  const r=new Speech();recognition.current=r;r.lang='en-IN';r.interimResults=false;r.onstart=()=>setRecording(true);r.onend=()=>setRecording(false);
  r.onerror=()=>{setRecording(false);setError('Dictation stopped. Your draft is still here.');};r.onresult=(e:any)=>{setForce('ask');setQuery(q=>q+(q?' ':'')+e.results[0][0].transcript);};r.start();
 }
 return <Dialog title="Search or ask Orby" onClose={close} beforeClose={()=>{if(mode!=='find'&&text){setDiscard(true);return false;}return true;}} wide variant="command">
  <div className={'command-workspace unified-command '+(mode!=='find'?'with-orby':'')}>
   {discard&&<div className="unsaved-note-guard" role="alert"><p>Your question has not been sent.</p><button className="button secondary" onClick={()=>setDiscard(false)}>Keep writing</button><button className="button secondary" onClick={close}>Discard & close</button></div>}
   <div className="command-input">
    <Search size={21}/><textarea ref={input} rows={query.includes('\n')?3:1} aria-label="Search or ask Orby" value={query} onChange={e=>change(e.target.value)} placeholder="Search anything, or ask a question…" onKeyDown={e=>{if(mode==='find'&&e.key==='ArrowDown'){e.preventDefault();setCursor(n=>Math.min(13,Math.max(0,results.length-1),n+1));}if(mode==='find'&&e.key==='ArrowUp'){e.preventDefault();setCursor(n=>Math.max(0,n-1));}if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();void send();}}}/>
    <button className={'icon-button '+(recording?'recording':'')} aria-label={recording?'Stop dictation':'Dictate a question'} onClick={dictate}><Mic size={18}/></button>
    {mode!=='find'&&<div className="orby-emergence"><Orby state={characterState}/></div>}
   </div>
   {incoming&&<div className="incoming-context" role="status"><p>Your extension has new context. Your current draft is preserved.</p><button className="text-button" onClick={()=>{setQuery(incoming);setForce('ask');setIncoming('');}}>Use extension context</button><button className="text-button" onClick={()=>setIncoming('')}>Keep this draft</button></div>}
   {error&&<p className="command-error" role="alert">{error}</p>}
   {mode==='find'?<div ref={resultList} className="command-results" aria-label="Workspace results">
    {results.slice(0,14).map((r,i)=><button key={r.kind+r.id} aria-current={i===cursor?true:undefined} className={i===cursor?'selected':''} onClick={()=>open(r.kind,r.id)}><span className="result-type">{r.kind.replace('-view','')}</span><span><strong>{r.title}</strong><small>{r.text.slice(0,90)}</small></span><ArrowUpRight size={16}/></button>)}
    {text&&searchState==='pending'&&<p role="status">Checking your workspace…</p>}
    {searchState==='failed'&&<div className="command-empty" role="status"><h3>Saved search is unavailable</h3><p>Showing loaded matches. This does not mean your records are missing.</p><button className="text-button" onClick={()=>setForce('ask')}>Ask Orby instead<ArrowUpRight size={14}/></button></div>}
    {!text&&<div className="command-discovery"><div><h3>What are you working on?</h3><p>A problem name opens your record. A question brings Orby into the conversation.</p><div className="command-suggestions"><button onClick={()=>change('revision')}>Find revision work<ArrowUpRight size={14}/></button><button onClick={()=>change('Why does my approach fail?')}>Work through a doubt<ArrowUpRight size={14}/></button></div></div></div>}
   </div>:mode==='do'?<div className="command-plan"><h3>Let’s review the schedule.</h3><p>Orby can bring up your recovery proposal. This request will not change dates on its own.</p><button className="button primary" onClick={propose}>Review recovery proposal</button><button className="text-button" onClick={()=>setForce('find')}>Search records instead</button></div>:<div className="command-coaching">
    <div className="command-routing" role="status"><span>{sending?'Thinking with your context':!configured?'Orby · connection needed':last?.pending?'Orby · response pending':'Orby · let’s work through it'}</span>{text&&results.length>0&&<button className="text-button" onClick={()=>setForce('find')}>See {results.length} matching records</button>}</div>
    {context&&<button className={'context-chip '+(!includeContext?'excluded':'')} aria-pressed={includeContext} onClick={()=>setIncludeContext(v=>!v)}><span>{context.title}</span>{includeContext?<Check size={13}/>:<X size={13}/>}</button>}
    {!configured&&<div className="coach-connection-note"><p>{connection?.status==='error'?connection.message:'Connect coaching once, then ask from here or beside your code. Questions are saved if the provider is unavailable.'}</p><button className="text-button" onClick={()=>configure(query)}>Set up coaching<ArrowUpRight size={14}/></button></div>}
    {messages.some(m=>m.timestamp<openedAt.current)&&<button className="text-button conversation-history-toggle" aria-expanded={showHistory} onClick={()=>setShowHistory(v=>!v)}>{showHistory?'Hide earlier conversations':'Earlier conversations'}</button>}<div className="command-messages" aria-live="polite">{messages.filter(m=>showHistory||m.timestamp>=openedAt.current).map(m=><article key={m.id} className={'command-message '+m.role}><strong>{m.role==='user'?'You':'Orby'}</strong>{m.role==='assistant'?<LearningResponse text={m.text}/>:<p>{m.text}</p>}{m.pending&&<small>{job?.error||'Response queued · tracking continues'}</small>}</article>)}</div>
    <div className="command-send"><label>Help with<select value={intent} onChange={e=>{setIntent(e.target.value);setConfirmSolution(false);}}>{[['discuss','Discussion'],['reasoning','Reasoning'],['debug','Debugging'],['complexity','Complexity'],['hint','A hint'],['review','Review'],['solution','Full solution']].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><button className="button primary" disabled={!text||sending} onClick={()=>void send()}>{sending?'Working…':configured?'Send':'Save question'}<ArrowUp size={16}/></button></div>
    {confirmSolution&&<div className="solution-confirmation"><p>Reveal a full solution? This assistance will be recorded.</p><button className="button secondary" onClick={()=>{setIntent('hint');setConfirmSolution(false);}}>Use a hint</button><button className="button primary" onClick={()=>void send(true)}>Reveal solution</button></div>}
   </div>}
   <footer className="command-footer"><span>{mode==='find'?'↑ ↓ select · Enter open':'Enter send · Shift Enter new line'}</span><span>Esc close</span><span className="command-mobile-hint">{mode==='find'?'Tap a result to open it':'Your question stays editable before sending'}</span></footer>
  </div>
 </Dialog>;
}
