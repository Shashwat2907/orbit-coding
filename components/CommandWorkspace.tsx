'use client';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {ArrowUpRight,ArrowUp,Check,Mic,AudioLines,Search,X} from 'lucide-react';
import {coachingSendSignature,createWorkspaceDraftStore,type DraftSource,type WorkspaceDraftStore} from '@/lib/client/workspace-drafts';
import {CoachingContextChanged,type CoachingProgress} from '@/lib/client/coaching-stream';
import type {Task,Workspace} from '@/lib/domain/types';
import {voiceCall} from '@/shared/voice-call.mjs';
import {naturalVoice,requestSpeech as requestSpeechAudio} from '@/shared/natural-voice.mjs';
import {geminiSessionHeaders,useGeminiSession} from '@/lib/client/gemini-session';
import {voiceFeedback} from '@/shared/voice-feedback.mjs';
import {voiceSession} from '@/shared/voice-session.mjs';
import {spokenResponse} from '@/shared/learning-response.mjs';
import {conversationReset,contextChangedMessage,olderQuestionMessage} from '@/lib/domain/conversation-context';
import {threadKey,threadMessages,inferHelpIntent,type CoachContext} from '@/lib/domain/coaching-thread';
import {commandText,resolveCommand,type CommandMode} from '@/lib/domain/command-intent';
import {search as searchWorkspace} from '@/lib/domain/search';
import Dialog from './Dialog';
import Orby from './Orby';
import LearningResponse from './LearningResponse';


const requestSpeech=(payload:Parameters<typeof requestSpeechAudio>[0],signal?:AbortSignal)=>requestSpeechAudio(payload,signal,geminiSessionHeaders());

export type ChatHandoff={key:string;draft:string;source:DraftSource;includeContext:boolean;preferSavedContext?:boolean;contextSegmentId?:string;taskId?:string;context?:CoachContext};
type Props={draftStore?:WorkspaceDraftStore;instant?:boolean;s:Workspace;context?:Task;problemContext?:CoachContext;savedConversationId?:string;initialMode:CommandMode;initialText?:string;onDraftChange:(text:string)=>void;close:()=>void;open:(kind:string,id:string)=>void;mutate:(path:string,payload:Record<string,unknown>,method?:string,progress?:CoachingProgress)=>Promise<Workspace|null>;chats:(handoff:ChatHandoff)=>void;configure:(draft:string)=>void;propose:()=>void};
export default function CommandWorkspace({draftStore,instant=false,s,context,problemContext,savedConversationId,initialMode,initialText='',onDraftChange,close,open,mutate,configure,propose,chats}:Props){
 const [localDraftStore]=useState(createWorkspaceDraftStore),store=draftStore||localDraftStore;
 const [query,setQuery]=useState(initialText),[force,setForce]=useState<CommandMode|null>(initialMode==='find'?null:initialMode),[cursor,setCursor]=useState(0),[remote,setRemote]=useState<ReturnType<typeof searchWorkspace>|null>(null),[searchState,setSearchState]=useState<'pending'|'ready'|'failed'>('pending'),[sending,setSending]=useState(false),[error,setError]=useState(''),[recording,setRecording]=useState(false),[confirmSolution,setConfirmSolution]=useState(false),[includeUnresetContext,setIncludeUnresetContext]=useState(true),[pickedContext,setPickedContext]=useState<{segmentId:string;problem?:CoachContext;taskId?:string}>(),[recoveredVoice,setRecoveredVoice]=useState(''),[incoming,setIncoming]=useState(''),[showHistory,setShowHistory]=useState(false);
 const [streamedReply,setStreamedReply]=useState('');
 const [preview,setPreview]=useState<{key:string;text:string}|null>(null),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 const [voiceMode,setVoiceMode]=useState(false),[voicePhase,setVoicePhase]=useState('idle'),[interim,setInterim]=useState(''),[voiceTranscript,setVoiceTranscript]=useState('');const voice=useRef<ReturnType<typeof voiceCall>|null>(null),respond=useRef<(question:string)=>Promise<string|undefined>>(async()=>undefined);
 const draftInputSource=useRef<'typed'|'dictation'|'voice'>('typed');
 const dictation=useRef<ReturnType<typeof voiceSession>|null>(null),[dictationPhase,setDictationPhase]=useState('idle'),[dictationPreview,setDictationPreview]=useState('');
 const audioHost=useRef<HTMLDivElement>(null);
 const input=useRef<HTMLTextAreaElement>(null),resultList=useRef<HTMLDivElement>(null),previousInitial=useRef(initialText);
 const [openedAt]=useState(()=>new Date().toISOString());
 const text=commandText(query),results=remote??searchWorkspace(s,text);
 const exact=results.some(r=>r.id.toLowerCase()===text.toLowerCase()||r.title.toLowerCase()===text.toLowerCase());
 const mode=force||resolveCommand(query,exact,results.length,searchState);
 const hasSessionKey=useGeminiSession();
 const connection=s.connections.find(c=>c.id==='gemini'),configured=Boolean(s.settings.aiConsent&&hasSessionKey);
 const proposedKey=savedConversationId&&conversationReset(s,savedConversationId)?savedConversationId:threadKey({taskId:context?.id,context:problemContext,conversationId:savedConversationId});
 const proposedReset=conversationReset(s,proposedKey);
 const conversationId=proposedReset||includeUnresetContext?proposedKey:threadKey({});
 const reset=conversationReset(s,conversationId),segmentId=reset?.id??null;
 const includeContext=reset?pickedContext?.segmentId===reset.id&&pickedContext.problem===problemContext&&pickedContext.taskId===context?.id:includeUnresetContext;
 const messages=threadMessages(s.messages,conversationId,undefined,true).slice(-12),last=messages.findLast(message=>!reset||message.contextSegmentId===segmentId);
 const job=s.jobs.find(j=>j.kind==='coaching'&&j.payload.userMessageId===last?.id);
 const characterState=voicePhase==='speaking'?'speaking':voicePhase==='thinking'||voicePhase==='transcribing'||dictationPhase==='transcribing'?'thinking':recording||dictationPhase==='listening'?'listening':sending?'thinking':error||connection?.status==='error'?'uncertain':last?.pending&&!text?'resting':!text&&last?.role==='assistant'?'helping':'attentive';
 useEffect(()=>{input.current?.focus();},[]);
 const latestDraft=useRef(query);useLayoutEffect(()=>{latestDraft.current=query;},[query]);
 useEffect(()=>()=>onDraftChange(latestDraft.current),[onDraftChange]);
 useEffect(()=>()=>{voice.current?.dispose();dictation.current?.dispose();window.speechSynthesis?.cancel();},[]);
 useEffect(()=>{if(initialText===previousInitial.current)return;const old=previousInitial.current;previousInitial.current=initialText;if(!initialText||initialText===query)return;if(query&&query!==old)setIncoming(initialText);else{setQuery(initialText);setForce('ask');}},[initialText,query]);
 useEffect(()=>{resultList.current?.querySelector('[aria-current="true"]')?.scrollIntoView({block:'nearest',behavior:'instant'});},[cursor]);
 useEffect(()=>{
  setCursor(0);setRemote(null);setSearchState('pending');if(!text){setSearchState('ready');return;}
  const controller=new AbortController();
  const timer=setTimeout(async()=>{try{const r=await fetch('/api/search?q='+encodeURIComponent(text),{signal:controller.signal});if(!r.ok)throw new Error();setRemote(await r.json());setSearchState('ready');}catch{if(!controller.signal.aborted)setSearchState('failed');}},220);
  return()=>{clearTimeout(timer);controller.abort();};
 },[text]);
 function change(value:string){draftInputSource.current='typed';setQuery(value);setForce(null);setSearchState('pending');setConfirmSolution(false);setError('');}
 async function send(confirmed=false,spokenQuestion?:string){
  const inputSource=spokenQuestion!==undefined?'voice':draftInputSource.current;const question=spokenQuestion??text;
  if(!question||sending)return;
  if(!spokenQuestion&&mode==='find'){const record=results[cursor];if(record)open(record.kind,record.id);return;}
  if(!spokenQuestion&&mode==='do')return;
  if(!configured){configure(query);return;}
  const resolvedIntent=inferHelpIntent(question);if(resolvedIntent==='solution'&&!confirmed){if(spokenQuestion){draftInputSource.current='voice';setQuery(spokenQuestion);}setConfirmSolution(true);if(spokenQuestion)throw new Error('Confirm below before revealing a complete solution.');return;}
  const sendKey=conversationId,payload={text:question,intent:'auto',inputSource,interactionMode:inputSource==='voice'&&voiceMode?'voice':'text',conversationId,contextSegmentId:segmentId,includeContext:reset?includeContext:undefined,context:includeContext?problemContext:undefined,taskId:includeContext?context?.id:undefined,fullSolution:resolvedIntent==='solution'&&confirmed};
  const requestId=store.beginSend(sendKey,coachingSendSignature(payload));if(!requestId){setError('Another question is being answered. Your draft stays here.');return;}
  const queryAtSend=query;let receivedPreview=false,acknowledged=false;setSending(true);setError('');setPreview(null);
  try{const result=await mutate('coach',{...payload,requestId},'POST',{onText:text=>{receivedPreview=true;if(mounted.current)setPreview({key:conversationId,text});}});
   if(!result){setError('Your question could not be sent. Your draft is still here.');return;}
   const outcome=(result as Workspace & {coachingResult?:{replyId?:string;pendingReason?:string}}).coachingResult;
   const response=result.messages.find(m=>m.id===outcome?.replyId);
   if(!response){setError(outcome?.pendingReason||'Question saved. Send it again from an active session to retry.');return;}
   acknowledged=true;
   if(!spokenQuestion&&latestDraft.current===queryAtSend){draftInputSource.current='typed';setQuery('');}
   setForce('ask');setConfirmSolution(false);
   if(receivedPreview&&mounted.current)setStreamedReply(response.id);
   if(confirmed&&voiceMode)void voice.current?.reply(spokenResponse(response.text));
   return response.text;
  }catch(e){
   if(e instanceof CoachingContextChanged){
    setPickedContext(undefined);
    if(spokenQuestion!==undefined){
     if(latestDraft.current.trim())setRecoveredVoice(spokenQuestion);
     else{draftInputSource.current='voice';setQuery(spokenQuestion);setForce('ask');}
     endCall();
    }
    setError(contextChangedMessage);
   }else setError(e instanceof Error?e.message:'Coaching is unavailable. Your draft is preserved.');
  }
  finally{store.finishSend(sendKey,requestId,acknowledged);if(mounted.current){setPreview(null);setSending(false);}}
 }
 useLayoutEffect(()=>{respond.current=async question=>{const response=await send(false,question);return response?spokenResponse(response):undefined;};});
 function dictate(recorded=true){
  if(!configured){configure(query);return;}
  dictation.current?.dispose();setDictationPhase('idle');setForce('ask');setVoiceMode(true);setError('');voice.current?.dispose();
  voice.current=voiceCall({onNotice:setError,...naturalVoice({request:requestSpeech,warmup:signal=>requestSpeech({prepare:true},signal),onNotice:setError}),respond:question=>respond.current(question),onState:(phase,level)=>{setVoicePhase(phase);setRecording(phase==='listening');voiceFeedback(audioHost.current,phase,level);},onTranscript:(final,partial)=>{setInterim(partial);setVoiceTranscript(final);},onError:setError,transcribe:async payload=>{const r=await fetch('/api/voice',{method:'POST',headers:{'Content-Type':'application/json',...geminiSessionHeaders()},body:JSON.stringify(payload),redirect:'error'}),data:any=await r.json();return r.ok?data:{ok:false,error:data.error};}});void voice.current.start(recorded);
 }
 function dictateMessage(){
  if(!configured){configure(query);return;}
  if(['listening','calibrating'].includes(dictationPhase)){dictation.current?.stop();return;}
  setError('');setDictationPreview('');dictation.current?.dispose();
  dictation.current=voiceSession({onNotice:setError,onState:(p,l)=>{setDictationPhase(p);voiceFeedback(audioHost.current,p,l);},onTranscript:(final,partial)=>{setDictationPreview(partial);if(final){draftInputSource.current='dictation';setQuery(q=>[q,final].filter(Boolean).join(' '));setForce(null);setSearchState('pending');}},onError:setError,transcribe:async payload=>{const r=await fetch('/api/voice',{method:'POST',headers:{'Content-Type':'application/json',...geminiSessionHeaders()},body:JSON.stringify(payload),redirect:'error'});return await r.json();},onTurnEnd:()=>{setDictationPhase('idle');input.current?.focus();}});void dictation.current.start(true);
 }
 function endCall(){voice.current?.end();setVoiceMode(false);setRecording(false);setVoicePhase('idle');}

 return <Dialog instant={instant} title="Search or ask Orby" onClose={close} wide variant="command">
  <div ref={audioHost} className={'command-workspace unified-command '+(mode!=='find'?'with-orby':'')}>
   {!voiceMode&&<div className="command-input">
    <Search size={21}/><textarea ref={input} wrap="off" rows={query.includes('\n')?3:1} aria-label="Search or ask Orby" value={query} onChange={e=>change(e.target.value)} placeholder="Search anything, or ask a question…" onKeyDown={e=>{if(mode==='find'&&e.key==='ArrowDown'){e.preventDefault();setCursor(n=>Math.min(13,Math.max(0,results.length-1),n+1));}if(mode==='find'&&e.key==='ArrowUp'){e.preventDefault();setCursor(n=>Math.max(0,n-1));}if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();void send();}}}/>
    <button className="icon-button" aria-label={['listening','calibrating'].includes(dictationPhase)?'Finish dictation':'Dictate message'} title="Dictate a message" aria-pressed={['listening','calibrating'].includes(dictationPhase)} disabled={dictationPhase==='transcribing'} onClick={dictateMessage}>{['listening','calibrating'].includes(dictationPhase)?<span className="voice-input-wave">{Array.from({length:5},(_,i)=><i key={i}/>)}</span>:<Mic size={18}/>}</button><button className={'icon-button '+(recording?'recording':'')} aria-label="Start a voice call" title="Talk with Orby" disabled={dictationPhase==='transcribing'} onClick={()=>dictate()}><AudioLines size={18}/></button>
    {mode!=='find'&&!voiceMode&&<div className="orby-emergence"><Orby state={characterState}/></div>}
   </div>}
   {!voiceMode&&dictationPhase!=='idle'&&<p className="dictation-feedback" role="status">{dictationPreview||(dictationPhase==='calibrating'?'Getting your microphone ready…':dictationPhase==='transcribing'?'Transcribing your words…':dictationPhase==='error'?'Dictation paused':'Listening — words appear after a pause.')}</p>}
   {voiceMode&&<div className="voice-workspace" data-phase={voicePhase}><div className="voice-character"><Orby state={characterState}/></div><div className="voice-wave" aria-hidden="true">{Array.from({length:7},(_,i)=><i key={i}/>)}</div><strong>{{calibrating:'Getting your microphone ready',listening:'I’m listening',transcribing:'Making sense of your words',thinking:'Thinking with you',speaking:'Here’s what I see',paused:'Call paused'}[voicePhase]||'Your turn, at your pace'}</strong><p aria-live="polite">{voiceTranscript+(interim?' '+interim:'')||'Speak naturally. A pause sends your turn.'}</p><div className="voice-controls"><button className="button secondary" disabled={sending||['calibrating','thinking','transcribing'].includes(voicePhase)} onClick={()=>voicePhase==='listening'?voice.current?.finish():void voice.current?.interrupt()}>{voicePhase==='listening'?'Finish now':voicePhase==='speaking'?'Interrupt & speak':voicePhase==='paused'?'Resume listening':'Please wait'}</button><button className="button primary" onClick={endCall}>End call</button></div>{voicePhase==='paused'&&<div className="voice-controls"><button className="text-button" onClick={()=>dictate()}>Retry microphone</button><button className="text-button" onClick={endCall}>Back to text</button></div>}<small>Replies are spoken aloud. Recorded audio is transcribed by Gemini and is not stored.</small></div>}
   {incoming&&<div className="incoming-context" role="status"><p>Your extension has new context. Your current draft is preserved.</p><button className="text-button" onClick={()=>{setQuery(incoming);setForce('ask');setIncoming('');}}>Use extension context</button><button className="text-button" onClick={()=>setIncoming('')}>Keep this draft</button></div>}
   {recoveredVoice&&<div className="incoming-context"><p>Your call transcript is ready to send.</p><button className="text-button" onClick={()=>{setQuery(value=>[value,recoveredVoice].filter(Boolean).join('\n'));setForce('ask');draftInputSource.current='voice';setRecoveredVoice('');}}>Add to draft</button></div>}
   {error&&<p className="command-error" role="alert">{error}</p>}
   {mode==='find'?<div ref={resultList} className="command-results" aria-label="Workspace results">
    {results.slice(0,14).map((r,i)=><button key={r.kind+r.id} aria-current={i===cursor?true:undefined} className={i===cursor?'selected':''} onClick={()=>open(r.kind,r.id)}><span className="result-type">{r.kind.replace('-view','')}</span><span><strong>{r.title}</strong><small>{r.text.slice(0,90)}</small></span><ArrowUpRight size={16}/></button>)}
    {text&&searchState==='pending'&&<p role="status">Checking your workspace…</p>}
    {searchState==='failed'&&<div className="command-empty" role="status"><h3>Saved search is unavailable</h3><p>Showing loaded matches. This does not mean your records are missing.</p><button className="text-button" onClick={()=>setForce('ask')}>Ask Orby instead<ArrowUpRight size={14}/></button></div>}
    {!text&&<div className="command-discovery"><div><h3>What are you working on?</h3><p>A problem name opens your record. A question brings Orby into the conversation.</p><div className="command-suggestions"><button onClick={()=>change('revision')}>Find revision work<ArrowUpRight size={14}/></button><button onClick={()=>change('Why does my approach fail?')}>Work through a doubt<ArrowUpRight size={14}/></button></div></div></div>}
   </div>:mode==='do'?<div className="command-plan"><h3>Let’s review the schedule.</h3><p>Orby can bring up your recovery proposal. This request will not change dates on its own.</p><button className="button primary" onClick={propose}>Review recovery proposal</button><button className="text-button" onClick={()=>setForce('find')}>Search records instead</button></div>:<div className="command-coaching">
    <div className="command-routing" role="status"><button className="text-button" disabled={sending} onClick={()=>chats({key:conversationId,draft:text,source:draftInputSource.current,includeContext,contextSegmentId:reset?.id,taskId:reset||includeContext?context?.id:undefined,context:reset||includeContext?problemContext:undefined})}>Continue in Chats</button><span>{sending?'Thinking with your context':!configured?'Orby · connection needed':last?.pending?'Orby · response pending':'Orby · let’s work through it'}</span>{text&&results.length>0&&<button className="text-button" onClick={()=>setForce('find')}>See {results.length} matching records</button>}</div>
    {(context||problemContext)&&<button className={'context-chip '+(!includeContext?'excluded':'')} aria-pressed={includeContext} onClick={()=>reset?setPickedContext(includeContext?undefined:{segmentId:reset.id,problem:problemContext,taskId:context?.id}):setIncludeUnresetContext(v=>!v)}><span>{reset&&!includeContext?'Use this context · ':''}{problemContext?.title||context?.title}</span>{includeContext?<Check size={13}/>:<X size={13}/>}</button>}
    {!configured&&<div className="coach-connection-note"><p>{connection?.status==='error'?connection.message:'Add a Gemini key for this session to ask Orby for AI coaching.'}</p><button className="text-button" onClick={()=>configure(query)}>Set up coaching<ArrowUpRight size={14}/></button></div>}
    {messages.some(m=>m.timestamp<openedAt)&&<button className="text-button conversation-history-toggle" aria-expanded={showHistory} onClick={()=>setShowHistory(v=>!v)}>{showHistory?'Hide earlier conversations':'Earlier conversations'}</button>}{problemContext&&includeContext&&<p className="quiet-note">Using the saved problem and code snapshot. The extension reads your live editor when you ask there.</p>}<div className={'command-messages '+(voiceMode?'voice-collapsed':'')} aria-live={sending?'off':'polite'}>{messages.filter(m=>showHistory||m.timestamp>=openedAt).map(m=><article key={m.id} className={'command-message '+m.role}><strong>{m.role==='user'?'You':'Orby'}</strong>{m.role==='assistant'?<LearningResponse text={m.text} animate={m.timestamp>=openedAt&&!sending&&m.id!==streamedReply}/>:<p>{m.text}</p>}{m.pending&&<small>{reset&&m.contextSegmentId!==segmentId?olderQuestionMessage:job?.error||'Response queued · tracking continues'}</small>}</article>)}{sending&&preview?.key===conversationId&&<article className="command-message assistant" aria-live="off"><strong>Orby · receiving answer…</strong><p className="orby-stream-preview">{preview.text}</p></article>}</div>
    <div className="command-send"><button className="button primary" disabled={!text||sending} onClick={()=>void send()}>{sending?'Working…':'Send'}<ArrowUp size={16}/></button></div>
    {confirmSolution&&<div className="solution-confirmation"><p>Reveal a full solution? This assistance will be recorded.</p><button className="button secondary" onClick={()=>{setQuery('Give me only a hint: '+query);setConfirmSolution(false);}}>Use a hint</button><button className="button primary" onClick={()=>void send(true)}>Reveal solution</button></div>}
   </div>}
   <footer className="command-footer"><span>{voiceMode?'Pause to send · End call to finish':mode==='find'?'↑ ↓ select · Enter open':'Enter send · Shift Enter new line'}</span><span>Esc close</span><span className="command-mobile-hint">{voiceMode?'A pause sends your turn automatically':mode==='find'?'Tap a result to open it':'Your question stays editable before sending'}</span></footer>
  </div>
 </Dialog>;
}
