'use client';
import {useEffect, useRef, useState} from 'react';
import {ArrowUpRight, ArrowUp, Check, Mic, Search, X} from 'lucide-react';
import {motion, useReducedMotion} from 'motion/react';
import type {Task, Workspace} from '@/lib/domain/types';
import {commandIntent, commandText, type CommandMode} from '@/lib/domain/command-intent';
import {search as searchWorkspace} from '@/lib/domain/search';
import Dialog from './Dialog';
import Orby from './Orby';

type Props={s:Workspace;context?:Task;initialMode:CommandMode;initialText?:string;close:()=>void;open:(kind:string,id:string)=>void;mutate:(path:string,payload:Record<string,unknown>,method?:string)=>Promise<Workspace|null>;configure:(draft:string)=>void;propose:()=>void};
export default function CommandWorkspace({s,context,initialMode,initialText='',close,open,mutate,configure,propose}:Props) {
  const [query,setQuery]=useState(initialText),[override,setOverride]=useState<CommandMode|null>(initialMode==='find'?null:initialMode),[cursor,setCursor]=useState(0),[remote,setRemote]=useState<ReturnType<typeof searchWorkspace>|null>(null),[loading,setLoading]=useState(false),[sending,setSending]=useState(false),[error,setError]=useState(''),[recording,setRecording]=useState(false),[confirmSolution,setConfirmSolution]=useState(false),[intent,setIntent]=useState('discuss'),[includeContext,setIncludeContext]=useState(true),[discard,setDiscard]=useState(false),[incoming,setIncoming]=useState('');
  const reduced=useReducedMotion(), input=useRef<HTMLTextAreaElement>(null), recognition=useRef<any>(null),resultList=useRef<HTMLDivElement>(null);
  const previousInitial=useRef(initialText);
  useEffect(()=>{if(initialText===previousInitial.current)return;const old=previousInitial.current;previousInitial.current=initialText;if(!initialText)return;if(query&&query!==old)setIncoming(initialText);else{setQuery(initialText);setOverride('ask');}},[initialText,query]);
  const mode=override||commandIntent(query), text=commandText(query), results=remote??searchWorkspace(s,text),configured=s.settings.aiConsent&&s.connections.some(c=>c.id==='gemini'&&!!c.lastSync);
  useEffect(()=>{input.current?.focus();},[]);
  useEffect(()=>{resultList.current?.querySelector('[aria-current="true"]')?.scrollIntoView({block:'nearest',behavior:'instant'});},[cursor]);
  useEffect(()=>()=>recognition.current?.stop(),[]);
  useEffect(()=>{
    setCursor(0);setRemote(null);if(mode!=='find'||!text){setLoading(false);return;}
    const controller=new AbortController();setLoading(true);
    const timer=setTimeout(async()=>{try{const r=await fetch('/api/search?q='+encodeURIComponent(text),{signal:controller.signal});if(!r.ok)throw new Error('Search is unavailable. Showing loaded records.');setRemote(await r.json() as ReturnType<typeof searchWorkspace>);setError('');}catch(e){if(!controller.signal.aborted)setError(String(e));}finally{if(!controller.signal.aborted)setLoading(false);}},180);
    return()=>{clearTimeout(timer);controller.abort();};
  },[mode,text]);
  async function send(confirmed=false){
    if(!text||sending)return;
    if(mode==='find'){const r=results[cursor];if(r)open(r.kind,r.id);return;}
    if(mode==='do')return;
    if(intent==='solution'&&!confirmed){setConfirmSolution(true);return;}
    setSending(true);setError('');
    const result=await mutate('coach',{text,intent,taskId:includeContext?context?.id:undefined,fullSolution:intent==='solution'});
    if(result){setQuery('');setConfirmSolution(false);}else setError('Your message could not be saved. It remains in the composer.');
    setSending(false);
  }
  function dictate(){
    if(recording){recognition.current?.stop();return;}
    const w=window as any,Speech=w.SpeechRecognition||w.webkitSpeechRecognition;
    if(!Speech){setError('Use your device’s keyboard dictation in this browser. You can edit the text before sending.');return;}
    const r=new Speech();recognition.current=r;r.lang='en-IN';r.interimResults=false;
    r.onstart=()=>setRecording(true);r.onend=()=>setRecording(false);r.onerror=()=>{setRecording(false);setError('Dictation stopped. Your text is still here.');};
    r.onresult=(e:any)=>{setOverride('ask');setQuery(q=>q+(q?' ':'')+e.results[0][0].transcript);};r.start();
  }
  const messages=s.messages.filter(m=>!includeContext||!context||m.taskId===context.id).slice(-8);
  return <Dialog title="Search or ask Orby" onClose={close} beforeClose={()=>{if(mode!=='find'&&text){setDiscard(true);return false;}return true;}} wide variant="command"><div className="command-workspace">{discard&&<div className="unsaved-note-guard" role="alert"><p>Your question has not been sent.</p><button className="button secondary" onClick={()=>setDiscard(false)}>Keep writing</button><button className="button secondary" onClick={close}>Discard & close</button></div>}
    <div className="command-input"><Search size={21}/><textarea ref={input} rows={query.includes('\n')?3:1} aria-label="Search or ask Orby" value={query} onChange={e=>{setQuery(e.target.value);setConfirmSolution(false);}} placeholder="Find a problem. Ask a question. Make a plan." onKeyDown={e=>{
      if(mode==='find'&&e.key==='ArrowDown'){e.preventDefault();setCursor(n=>Math.max(0,Math.min(13,results.length-1,n+1)));}
      if(mode==='find'&&e.key==='ArrowUp'){e.preventDefault();setCursor(n=>Math.max(0,n-1));}
      if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();void send();}
    }}/><button className={'icon-button '+(recording?'recording':'')} aria-label={recording?'Stop dictation':'Dictate a question'} onClick={dictate}><Mic size={18}/></button></div>
    <div className="command-controls"><div className="command-modes" aria-label="Command mode">{(['find','ask','do'] as const).map(id=><button key={id} aria-pressed={mode===id} className={mode===id?'selected':''} onClick={()=>setOverride(id)}>{mode===id&&<motion.span layoutId="command-mode" transition={reduced?{duration:0}:{type:'spring',stiffness:500,damping:38}}/>}<span>{id==='find'?'Find':id==='ask'?'Ask Orby':'Plan'}</span></button>)}</div>{override&&<button className="command-auto" onClick={()=>setOverride(null)}>Auto-detect</button>}{context&&mode!=='find'&&<button className={'context-chip '+(!includeContext?'excluded':'')} aria-pressed={includeContext} onClick={()=>setIncludeContext(v=>!v)}><span>{context.title}</span>{includeContext?<Check size={13}/>:<X size={13}/>}</button>}</div>
    {incoming&&<div className="incoming-context" role="status"><p>Your extension has a new question and problem context. Your current draft is still here.</p><button className="text-button" onClick={()=>{setQuery(incoming);setOverride('ask');setIncoming('');}}>Use extension context</button><button className="text-button" onClick={()=>setIncoming('')}>Keep this draft</button></div>}
    {error&&<p className="command-error" role="alert">{error}</p>}
    {mode==='find'?<div ref={resultList} className="command-results" aria-label="Workspace results">{results.slice(0,14).map((r,i)=><button key={r.kind+r.id} aria-current={i===cursor?true:undefined} className={i===cursor?'selected':''} onClick={()=>open(r.kind,r.id)}><span className="result-type">{r.kind.replace('-view','')}</span><span><strong>{r.title}</strong><small>{r.text.slice(0,90)}</small></span><ArrowUpRight size={16}/></button>)}{loading&&<p role="status">Searching all saved records…</p>}{text&&!results.length&&!loading&&<div className="command-empty"><h3>No matching records</h3><p>Try a problem name, task ID or topic.</p><button className="button secondary" onClick={()=>setOverride('ask')}>Ask Orby about “{text.slice(0,45)}”</button></div>}{!text&&<div className="command-discovery"><Orby state="attentive"/><div><h3>Your workspace, within reach.</h3><p>Search your tasks and learning history, or ask Orby with the current work in context.</p><div className="command-suggestions">{['Find my revision tasks','Why did my approach fail?'].map((q,i)=><button key={q} onClick={()=>{setOverride(i?'ask':'find');setQuery(i?q:'revision');input.current?.focus();}}>{q}<ArrowUpRight size={14}/></button>)}</div></div></div>}</div>:mode==='do'?<div className="command-plan"><Orby state="attentive"/><h3>Changes stay in your hands</h3><p>Review capacity and unfinished work as one proposal. Dates change only after you accept it.</p>{text&&<p className="quiet-note">“{text}” is a planning request. Natural-language schedule editing is not connected yet.</p>}<button className="button primary" onClick={propose}>Review a recovery proposal</button></div>:<div className="command-coaching"><div className="orby-presence"><Orby state={recording?'listening':sending?'thinking':error||!configured?'uncertain':messages.at(-1)?.pending?'resting':messages.length?'helping':'attentive'}/><div><strong>{recording?'Listening':sending?(configured?'Thinking with your context':'Saving your question'):configured?'Let’s work through it':'Coaching needs its provider setup'}</strong><p>{configured?'Ask for reasoning, a hint or a review. You can check every interpretation.':'Your questions can be saved and queued. A response needs a verified AI connection and your consent.'}</p>{!configured&&<button className="text-button" onClick={()=>configure(query)}>Set up coaching<ArrowUpRight size={14}/></button>}</div></div><div className="command-messages" aria-live="polite">{messages.map(m=><article key={m.id} className={'command-message '+m.role}><strong>{m.role==='user'?'You':'Orby'}</strong><p>{m.text}</p>{m.pending&&<small>Response queued · your tracking continues</small>}</article>)}</div><div className="command-send"><label>Help with<select value={intent} onChange={e=>{setIntent(e.target.value);setConfirmSolution(false);}}>{[['discuss','Discussion'],['reasoning','Reasoning'],['debug','Debugging'],['complexity','Complexity'],['hint','A hint'],['review','Review'],['solution','Full solution']].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><button className="button primary" disabled={!text||sending} onClick={()=>void send()}>{sending?'Saving…':configured?'Ask Orby':'Save question'}<ArrowUp size={16}/></button></div>{confirmSolution&&<div className="solution-confirmation"><p>Reveal a full solution? This assistance will be recorded.</p><button className="button secondary" onClick={()=>{setIntent('hint');setConfirmSolution(false);}}>Use a hint</button><button className="button primary" onClick={()=>void send(true)}>Reveal solution</button></div>}</div>}
    <footer className="command-footer"><span>⌘ K to open</span><span>{mode==='find'?'↑ ↓ select · Enter open':'Shift Enter for a new line'}</span><span>Esc close</span><span className="command-mobile-hint">{mode==='find'?'Tap a result to open it':mode==='do'?'Review changes before accepting':'Voice input stays editable before sending'}</span></footer>
  </div></Dialog>;
}
