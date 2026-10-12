'use client';
import {useEffect,useRef,useState} from 'react';
import {Collapsible} from '@base-ui/react/collapsible';
import {Clock3,ArrowUp,ArrowUpRight,MessageSquare,Mic,AudioLines,Plus,Pencil,Search,ChevronLeft,ChevronDown,ArrowDown,Code2,RefreshCw,FlaskConical,Check,ShieldCheck} from '@/components/Icons';
import type {Message,Workspace} from '@/lib/domain/types';
import type {CoachContext} from '@/lib/domain/coaching-thread';
import {inferHelpIntent} from '@/lib/domain/coaching-thread';
import {chatLibrary} from '@/lib/domain/chat-library';
import LearningResponse from './LearningResponse';
import Orby,{OrbyMark} from './Orby';
import PlatformIcon from './PlatformIcon';
import {voiceCall} from '@/shared/voice-call.mjs';
import {naturalVoice,requestSpeech} from '@/shared/natural-voice.mjs';
import {voiceSession} from '@/shared/voice-session.mjs';
import {spokenResponse} from '@/shared/learning-response.mjs';
type Chat=ReturnType<typeof chatLibrary>[number];
type Record={messages:Message[];before:string|null;title:string;taskId?:string;snapshot?:CoachContext&{capturedAt?:string}};
type Props={s:Workspace;mutate:(path:string,payload:{[key:string]:unknown},method?:string)=>Promise<Workspace|null>;configure:()=>void};
export default function ChatsWorkspace({s,mutate,configure}:Props){
 const [chats,setChats]=useState<Chat[]>([]),[query,setQuery]=useState(''),[next,setNext]=useState<number|null>(null),[id,setId]=useState(''),[record,setRecord]=useState<Record>(),[loading,setLoading]=useState(false),[error,setError]=useState(''),[sending,setSending]=useState(false),[drafts,setDrafts]=useState<{[key:string]:string}>({}),[confirmed,setConfirmed]=useState(false),[mobileThread,setMobileThread]=useState(false),[voiceMode,setVoiceMode]=useState(false),[phase,setPhase]=useState('idle'),[level,setLevel]=useState(0),[transcript,setTranscript]=useState(''),[latestReply,setLatestReply]=useState(''),[renaming,setRenaming]=useState(false),[titleDraft,setTitleDraft]=useState('');
 const [showTests,setShowTests]=useState(false),[smallScreen,setSmallScreen]=useState(false),[listError,setListError]=useState(''),[listing,setListing]=useState(true),[atBottom,setAtBottom]=useState(true),[contextOpen,setContextOpen]=useState(false);
 const lastHistoryButton=useRef<HTMLButtonElement|null>(null),newChatButton=useRef<HTMLButtonElement|null>(null),threadHeading=useRef<HTMLHeadingElement|null>(null);
 const scroll=useRef<HTMLDivElement>(null),input=useRef<HTMLTextAreaElement>(null),stick=useRef(true),active=useRef(id),voice=useRef<ReturnType<typeof voiceCall>|null>(null),respond=useRef<(q:string)=>Promise<string|undefined>>(async()=>undefined);active.current=id;
 const dictation=useRef<ReturnType<typeof voiceSession>|null>(null),[dictationPhase,setDictationPhase]=useState('idle'),[dictationPreview,setDictationPreview]=useState('');
 const draft=drafts[id]||'',connection=s.connections.find(c=>c.id==='gemini'),ready=Boolean(s.settings.aiConsent&&connection?.lastSync&&connection.status!=='error');
 function choose(key:string){if(key===active.current){setMobileThread(true);return;}setLoading(true);setContextOpen(false);setAtBottom(true);dictation.current?.dispose();setDictationPhase('idle');setDictationPreview('');voice.current?.end();setVoiceMode(false);setPhase('idle');setLevel(0);setTranscript('');setId(key);setRecord(undefined);setError('');setConfirmed(false);setRenaming(false);setMobileThread(true);setLatestReply('');stick.current=true;const url=new URL(location.href);url.searchParams.set('chat',key);history.replaceState(null,'',url);}
 function fresh(focus=true){choose('chat:'+crypto.randomUUID());if(focus)requestAnimationFrame(()=>input.current?.focus());}
 async function list(offset=0,signal?:AbortSignal){setListing(true);setListError('');try{const r=await fetch('/api/chats?q='+encodeURIComponent(query)+'&tests='+(showTests?'show':'hide')+'&offset='+offset,{signal}),data=await r.json() as {chats:Chat[];next:number|null;error?:string};if(!r.ok)throw new Error(data.error);if(!signal?.aborted){setChats(previous=>offset?[...previous,...data.chats]:data.chats);setNext(data.next);}}catch(e){if(!signal?.aborted)setListError(e instanceof Error?e.message:'Saved chats could not load.');}finally{if(!signal?.aborted)setListing(false);}}
 async function read(key:string,before?:string,signal?:AbortSignal){const r=await fetch('/api/chats?thread='+encodeURIComponent(key)+(before?'&before='+encodeURIComponent(before):''),{signal}),data=await r.json() as Record&{error?:string};if(!r.ok){if(r.status===404&&key.startsWith('chat:'))return;throw new Error(data.error);}if(active.current!==key||signal?.aborted)return;const height=scroll.current?.scrollHeight||0,top=scroll.current?.scrollTop||0;setRecord(old=>{if(before)return {...data,messages:[...new Map([...data.messages,...old?.messages||[]].map(m=>[m.id,m])).values()]};if(!old)return data;const merged=new Map(old.messages.map(m=>[m.id,m]));for(const message of data.messages)merged.set(message.id,message);return {...data,before:old.before,messages:[...merged.values()].sort((a,b)=>a.timestamp.localeCompare(b.timestamp))};});if(before)requestAnimationFrame(()=>{if(scroll.current)scroll.current.scrollTop=top+scroll.current.scrollHeight-height;});}
 useEffect(()=>{const controller=new AbortController(),timer=setTimeout(()=>{void list(0,controller.signal).catch(e=>{if(e.name!=='AbortError')setError(e.message);});},180);return()=>{clearTimeout(timer);controller.abort();};},[query,showTests,s.revision]);
 useEffect(()=>{const key=new URL(location.href).searchParams.get('chat');if(key){choose(key);}else fresh(false);return()=>{voice.current?.dispose();dictation.current?.dispose();};},[]);
 useEffect(()=>{if(!id)return;const controller=new AbortController();setLoading(true);void read(id,undefined,controller.signal).catch(e=>{if(e.name!=='AbortError')setError(e.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});return()=>controller.abort();},[id,s.revision]);
 useEffect(()=>{const media=matchMedia('(max-width:640px)'),update=()=>setSmallScreen(media.matches);update();media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);
 useEffect(()=>{if(smallScreen&&mobileThread)requestAnimationFrame(()=>threadHeading.current?.focus({preventScroll:true}));},[smallScreen,mobileThread]);
 useEffect(()=>{if(input.current){input.current.style.height='auto';input.current.style.height=Math.min(input.current.scrollHeight,144)+'px';}},[draft,id]);
 useEffect(()=>{if(stick.current&&scroll.current)scroll.current.scrollTop=scroll.current.scrollHeight;},[record?.messages.length,sending]);
 useEffect(()=>{const node=scroll.current;if(!node)return;const observer=new ResizeObserver(()=>{if(stick.current){node.scrollTop=node.scrollHeight;setAtBottom(true);}});observer.observe(node);if(node.firstElementChild)observer.observe(node.firstElementChild);return()=>observer.disconnect();},[id,voiceMode]);
 async function send(allowSolution=false,spoken?:string){const text=(spoken??draft).trim();if(!text||sending||loading)return;if(inferHelpIntent(text)==='solution'&&!allowSolution){setConfirmed(true);if(spoken)setDrafts(d=>({...d,[id]:text}));return;}setSending(true);setError('');stick.current=true;const key=id;
  try{const {capturedAt,...context}=record?.snapshot||{};const result=await mutate('coach',{requestId:crypto.randomUUID(),text,intent:'auto',interactionMode:voiceMode?'voice':'text',conversationId:key,taskId:record?.taskId,context:record?.snapshot?context:undefined,fullSolution:allowSolution});if(!result)throw new Error('Your question could not be saved. Your draft is preserved.');setDrafts(d=>({...d,[key]:''}));setConfirmed(false);const outcome=(result as Workspace&{coachingResult?:{replyId?:string;pendingReason?:string}}).coachingResult,reply=result.messages.find(m=>m.id===outcome?.replyId);if(active.current===key){setLatestReply(reply?.id||'');await read(key);}void list().catch(()=>{});if(!reply){if(active.current===key)setError(outcome?.pendingReason||'Question saved. The answer is queued.');return;}return reply.text;
  }catch(e){if(active.current===key)setError(e instanceof Error?e.message:'Connection interrupted. Your draft is preserved.');}finally{setSending(false);}}
 respond.current=async q=>{const text=await send(false,q);return text?spokenResponse(text):undefined;};
 function call(){dictation.current?.dispose();setDictationPhase('idle');setVoiceMode(true);setError('');voice.current?.dispose();voice.current=voiceCall({...naturalVoice({request:requestSpeech,onNotice:setError}),respond:q=>respond.current(q),onState:(p,l)=>{setPhase(p);setLevel(l);},onTranscript:(final,partial)=>setTranscript(final+(partial?' '+partial:'')),onError:setError,transcribe:async payload=>{const r=await fetch('/api/voice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}),data=await r.json() as {ok?:boolean;text?:string;error?:string};return r.ok?data:{ok:false,error:data.error};}});void voice.current.start(true);}
 function dictateMessage(){
  if(dictationPhase==='listening'){dictation.current?.stop();return;}
  const key=id;setError('');setDictationPreview('');dictation.current?.dispose();
  dictation.current=voiceSession({onState:(p,l)=>{setDictationPhase(p);setLevel(l);},onTranscript:(final,partial)=>{if(active.current!==key)return;setDictationPreview(partial);if(final)setDrafts(d=>({...d,[key]:[d[key],final].filter(Boolean).join(' ')}));},onError:setError,transcribe:async payload=>{const r=await fetch('/api/voice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});return await r.json();},onTurnEnd:()=>{setDictationPhase('idle');input.current?.focus();}});void dictation.current.start(true);
 }
 async function rename(){const key=id;try{const result=await mutate('chats',{conversationId:key,title:titleDraft.trim()},'PATCH');if(!result)throw new Error('Title could not be saved. Your edit is preserved.');if(active.current===key){setRecord(old=>old?{...old,title:result.chatTitles?.[key]||titleDraft.trim()}:old);setRenaming(false);}await list();}catch(e){setError(e instanceof Error?e.message:'Title could not be saved.');}}
 const visibleChats=[...Object.entries(drafts).filter(([key,text])=>text.trim()&&!chats.some(c=>c.id===key)&&(!query||text.toLowerCase().includes(query.toLowerCase()))).map(([key,text])=>({id:key,title:'Draft · '+text.slice(0,70),preview:'Not sent yet',updatedAt:'',count:0,pending:false,problemUrl:undefined,isTest:false})),...chats.filter(chat=>showTests||!chat.isTest)];
 const character=phase==='speaking'?'speaking':phase==='listening'?'listening':sending||phase==='thinking'||phase==='transcribing'||dictationPhase==='transcribing'?'thinking':dictationPhase==='listening'?'listening':error?'uncertain':'attentive';
 const hasMessages=Boolean(record?.messages.length),threadVisible=!smallScreen||mobileThread;
 const groups=new Map<string,typeof visibleChats>();
 for(const chat of visibleChats){
  const date=chat.updatedAt?new Date(chat.updatedAt):null,today=new Date();today.setHours(0,0,0,0);
  const yesterday=new Date(today);yesterday.setDate(today.getDate()-1);
  const label=!date?'Drafts':date>=today?'Today':date>=yesterday?'Yesterday':date.toLocaleDateString('en-IN',{month:'long',year:'numeric'});
  groups.set(label,[...(groups.get(label)||[]),chat]);
 }
 function backToHistory(){setMobileThread(false);requestAnimationFrame(()=>(lastHistoryButton.current||newChatButton.current)?.focus());}
 function jumpToLatest(){stick.current=true;setAtBottom(true);scroll.current?.scrollTo({top:scroll.current.scrollHeight,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});}
 function prompt(text:string){setDrafts(d=>({...d,[id]:text}));input.current?.focus();}
 const devUI=process.env.NEXT_PUBLIC_ORBIT_DEV_UI==='true';
 const displayText=(text:string)=>devUI?text:text.replace(/<noise>[\s\S]*?<\/noise>/g,'').replace(/<\/?noise>/g,'');
 const provider=record?.snapshot?.problemUrl?.includes('leetcode.com')?'leetcode':record?.snapshot?.problemUrl?.includes('codeforces.com')?'codeforces':null;
 return <section className="orby-room" data-thread-open={mobileThread} aria-label="Orby conversations">
  <aside className="room-history" aria-label="Saved conversations" aria-hidden={smallScreen&&mobileThread} inert={smallScreen&&mobileThread}>
   <header className="room-history-head"><h1>Conversations</h1><button ref={newChatButton} className="room-icon room-new" aria-label="New conversation" title="New conversation" onClick={()=>fresh()}><Plus size={19}/></button></header>
   <label className="room-find"><Search size={16}/><input aria-label="Search saved conversations" placeholder="Search conversations" value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <div className="room-history-scroll" aria-busy={listing}>
    {listError&&<div className="room-list-error" role="alert"><p>{listError}</p><button className="room-link" onClick={()=>void list()}>Try again <RefreshCw size={13}/></button></div>}
    {[...groups].map(([label,items])=><section className="room-history-group" key={label}><h2>{label}</h2>{items.map(chat=><button className="room-chat-row" key={chat.id} aria-current={id===chat.id?'page':undefined} onClick={e=>{lastHistoryButton.current=e.currentTarget;choose(chat.id);}}>
     <span className="room-chat-title">{chat.title}</span><span className="room-chat-preview">{displayText(chat.preview)}</span>
     <span className="room-chat-meta">{chat.problemUrl?.includes('leetcode.com')?<PlatformIcon provider="leetcode" size={13}/>:chat.problemUrl?.includes('codeforces.com')?<PlatformIcon provider="codeforces" size={13}/>:chat.isTest?<FlaskConical size={13}/>:<MessageSquare size={13}/>}<span>{chat.updatedAt?new Date(chat.updatedAt).toLocaleDateString('en-IN',{day:'numeric',month:'short'}):'Unsent draft'}</span>{chat.pending&&<span className="room-pending" role="status" aria-label="Response queued" title="Response queued"><Clock3 size={13}/></span>}</span>
    </button>)}</section>)}
    {listing&&!visibleChats.length&&<p className="room-history-empty" role="status">Loading your conversations…</p>}
    {!listing&&!listError&&!visibleChats.length&&<div className="room-history-empty"><MessageSquare size={22}/><p>{query?'No conversations match.':'Your saved conversations will appear here.'}</p>{query&&<button className="room-link" onClick={()=>setQuery('')}>Clear search</button>}</div>}
    {next!==null&&<button className="room-load" disabled={listing} onClick={()=>void list(next)}>{listing?'Loading…':'More conversations'}<ChevronDown size={14}/></button>}
   </div>
   <footer className="room-history-foot">{devUI&&<button className="room-test-toggle" aria-pressed={showTests} onClick={()=>setShowTests(v=>!v)}><FlaskConical size={14}/>{showTests?'Hide test chats':'Show test chats'}{showTests&&<Check size={14}/>}</button>}<span><ShieldCheck size={12}/>Private to your workspace</span></footer>
  </aside>
  <div className="room-thread" aria-hidden={smallScreen&&!mobileThread} inert={smallScreen&&!mobileThread}>
   <header className="room-thread-head">
    <button className="room-icon room-back" aria-label="Back to conversations" onClick={backToHistory}><ChevronLeft size={20}/></button>
    <span className="room-avatar"><OrbyMark state={character}/></span>
    <div className="room-thread-title">{renaming?<form className="room-rename" onSubmit={e=>{e.preventDefault();void rename();}}><input autoFocus aria-label="Conversation title" value={titleDraft} maxLength={100} onChange={e=>setTitleDraft(e.target.value)}/><button className="room-icon" aria-label="Save title" disabled={!titleDraft.trim()}><Check size={18}/></button><button type="button" className="room-link" onClick={()=>setRenaming(false)}>Cancel</button></form>:<><h2 ref={threadHeading} tabIndex={-1}>{record?.title||'Orby'}</h2><span>{!record?.snapshot&&'Your coding companion'}</span></>}</div>
    {record&&!renaming&&<button className="room-icon" aria-label="Rename conversation" title="Rename conversation" onClick={()=>{setTitleDraft(record.title);setRenaming(true);}}><Pencil size={16}/></button>}
   </header>
   {voiceMode?<div className="room-call"><div className="room-call-character">{threadVisible&&<Orby state={character} level={level}/>}</div><h2>{{listening:'I’m listening',thinking:'Thinking with you',transcribing:'Making sense of your words',speaking:'Here’s what I see',paused:'Call paused'}[phase]||'Starting your call'}</h2><p aria-live="polite">{transcript||'Speak naturally. A pause sends your turn.'}</p><div className="room-call-controls"><button className="button secondary" disabled={['thinking','transcribing'].includes(phase)} onClick={()=>phase==='listening'?voice.current?.finish():void voice.current?.interrupt()}>{phase==='listening'?'Finish my turn':'Interrupt & speak'}</button><button className="button secondary" onClick={()=>{voice.current?.end();setVoiceMode(false);setPhase('idle');}}>End call</button></div>{phase==='paused'&&<button className="room-link" onClick={call}>Retry microphone</button>}</div>:<div className="room-reading-area">
    <div className="room-transcript" ref={scroll} onScroll={()=>{const n=scroll.current;if(n){stick.current=n.scrollHeight-n.scrollTop-n.clientHeight<80;setAtBottom(stick.current);}}} aria-label="Conversation messages" tabIndex={0}>
     <div className={'room-message-column'+(!hasMessages?' is-empty':'')}>
      {record?.before&&<button className="room-earlier" onClick={()=>{stick.current=false;void read(id,record.before!).catch(e=>setError(e.message));}}>Load earlier messages <ChevronUpIcon/></button>}
      {loading&&!record&&<div className="room-loading" role="status"><OrbyMark state="thinking"/><p>Opening conversation…</p></div>}
      {!loading&&!hasMessages&&<div className="room-welcome"><div className="room-welcome-character">{threadVisible&&<Orby state={character} level={level}/>}</div><span className="room-welcome-kicker">A little clarity, beside your code.</span><h2>What are we working on?</h2><p>Talk through an idea, untangle a bug, or pick up where you left off.</p><div className="room-starters"><button onClick={()=>prompt('Help me reason through my approach.')}><Code2 size={16}/>Think through an approach <ArrowUpRight size={15}/></button><button onClick={()=>prompt('Help me understand what changed between my attempts.')}><RefreshCw size={16}/>Review my attempts <ArrowUpRight size={15}/></button></div></div>}
      {record?.messages.map(message=><article key={message.id} className={'room-message '+message.role} aria-label={message.role==='user'?'Your message':'Orby’s response'}>
       <div className="room-message-label">{message.role==='assistant'&&<OrbyMark state="attentive"/>}{message.role==='user'?'You':'Orby'}</div>
       <div className="room-message-body">{message.role==='assistant'?<LearningResponse text={displayText(message.text)} records={[...s.problems,...s.attempts]} animate={message.id===latestReply}/>:<p>{displayText(message.text)}</p>}</div>
       {message.pending&&<small className="room-message-pending" role="status" aria-label="Response queued" title="Response queued"><Clock3 size={13}/></small>}
      </article>)}
      {sending&&<div className="room-thinking" role="status"><OrbyMark state="thinking"/><span>Thinking with your context<span className="room-thinking-dots" aria-hidden="true">…</span></span></div>}
     </div>
    </div>
    {!atBottom&&hasMessages&&<button className="room-jump" onClick={jumpToLatest}><ArrowDown size={15}/>Latest messages</button>}
   </div>}
   <footer className="room-composer-area"><div className="room-composer-column">
    {record?.snapshot&&<Collapsible.Root open={contextOpen} onOpenChange={setContextOpen} className="room-context"><Collapsible.Trigger className="room-context-trigger">{provider?<PlatformIcon provider={provider} size={14}/>:<Code2 size={14}/>}<span>{record.snapshot.title||'Saved coding context'}</span><span className="room-context-caption">Saved context</span><ChevronDown size={14}/></Collapsible.Trigger><Collapsible.Panel className="room-context-panel"><div className="room-context-details"><p>{record.snapshot.capturedAt?'Captured '+new Date(record.snapshot.capturedAt).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'}):'Saved with this conversation.'} · {record.snapshot.code?'Code snapshot available':'No code snapshot'}</p><p>This is saved context. Refresh it from the extension for current editor changes.</p>{record.snapshot.problemUrl&&<a href={record.snapshot.problemUrl} target="_blank" rel="noreferrer">Open problem <ArrowUpRight size={14}/></a>}</div></Collapsible.Panel></Collapsible.Root>}
    {error&&<p role="alert" className="room-error">{error}</p>}
    {confirmed&&<div className="room-confirm"><p>Reveal a full solution? This help will be recorded.</p><div><button className="room-link" onClick={()=>void send(true)}>Reveal solution</button><button className="room-link" onClick={()=>setConfirmed(false)}>Keep writing</button></div></div>}
    {!ready&&<button className="room-link room-setup" onClick={configure}>Set up Orby intelligence <ArrowUpRight size={14}/></button>}
    {!voiceMode&&dictationPhase!=='idle'&&<p className="room-dictation" role="status">{dictationPreview||(dictationPhase==='transcribing'?'Transcribing your words…':dictationPhase==='error'?'Dictation paused':'Listening — words appear after a pause.')}</p>}
    {!voiceMode&&<form className="room-compose" onSubmit={e=>{e.preventDefault();void send();}}><textarea ref={input} rows={1} aria-label="Message Orby" placeholder="What’s on your mind?" value={draft} onChange={e=>{setDrafts(d=>({...d,[id]:e.target.value}));setConfirmed(false);}} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send();}}}/><div className="room-compose-tools"><button className="room-icon" type="button" aria-label={dictationPhase==='listening'?'Finish dictation':'Dictate message'} title="Dictate a message" aria-pressed={dictationPhase==='listening'} onClick={dictateMessage} disabled={!ready||loading||sending||dictationPhase==='transcribing'}>{dictationPhase==='listening'?<span className="voice-input-wave" style={{'--voice-level':level} as React.CSSProperties}>{Array.from({length:5},(_,i)=><i key={i}/>)}</span>:<Mic size={18}/>}</button><button className="room-icon" type="button" aria-label="Start voice call" title="Talk with Orby" onClick={call} disabled={!ready||loading||sending||dictationPhase==='transcribing'}><AudioLines size={18}/></button><button className="room-send" aria-label="Send message" disabled={!draft.trim()||sending||loading}><ArrowUp size={20}/></button></div></form>}
    <div className="room-composer-note"><span>Conversations are saved here.</span><span>Enter to send · Shift + Enter for a new line</span></div>
   </div></footer>
  </div>
 </section>;
}
function ChevronUpIcon(){return <ChevronDown size={14} style={{transform:'rotate(180deg)'}}/>;}
