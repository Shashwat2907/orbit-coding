'use client';
import {Fragment,useEffect,useLayoutEffect,useRef,useState,useSyncExternalStore} from 'react';
import {Collapsible} from '@base-ui/react/collapsible';
import {ArrowUp,ArrowUpRight,MessageSquare,Mic,AudioLines,Plus,Pencil,Search,ChevronLeft,ChevronDown,ArrowDown,Code2,RefreshCw,FlaskConical,Check,SlidersHorizontal,Paperclip,FileText,X} from 'lucide-react';
import {CoachingContextChanged,type CoachingProgress} from '@/lib/client/coaching-stream';
import type {Message,Workspace} from '@/lib/domain/types';
import {contextChangedMessage,olderQuestionMessage,type ConversationReset,type ResetConversation} from '@/lib/domain/conversation-context';
import type {CoachContext} from '@/lib/domain/coaching-thread';
import type {ContestChatHandoff} from '@/lib/domain/contest-review';
import type {ChatHandoff} from './CommandWorkspace';
import {contestChatTitle,isContestChat,coachingStyle,coachingStyles,inferHelpIntent,type CoachingStyle} from '@/lib/domain/coaching-thread';
import {coachingSendSignature,createWorkspaceDraftStore,type WorkspaceDraftStore} from '@/lib/client/workspace-drafts';
import {chatAttemptEvidenceIds,chatLibrary,type ChatAttemptEvidence} from '@/lib/domain/chat-library';
import {attachmentInput,prepareAttachment,rememberAttachment} from '@/lib/client/chat-attachments';
import {AttachmentPreview,SavedAttachment} from './ChatAttachment';
import Dialog from './Dialog';
import LearningResponse from './LearningResponse';
import Orby,{OrbyMark} from './Orby';
import PlatformIcon from './PlatformIcon';
import {voiceCall} from '@/shared/voice-call.mjs';
import {naturalVoice,requestSpeech as requestSpeechAudio} from '@/shared/natural-voice.mjs';
import {geminiSessionHeaders,useGeminiSession} from '@/lib/client/gemini-session';
import {voiceFeedback} from '@/shared/voice-feedback.mjs';
import {voiceSession} from '@/shared/voice-session.mjs';
import {spokenResponse} from '@/shared/learning-response.mjs';

const requestSpeech=(payload:Parameters<typeof requestSpeechAudio>[0],signal?:AbortSignal)=>requestSpeechAudio(payload,signal,geminiSessionHeaders());

type Chat=ReturnType<typeof chatLibrary>[number];
type ChatRecord={contextReset:ConversationReset|null;revision:number;messages:Message[];before:string|null;title:string;taskId?:string;snapshot?:CoachContext&{capturedAt?:string};attemptEvidence?:Record<string,ChatAttemptEvidence|null>};
type Props={onContextReset?:(key:string,reset:ConversationReset,revision?:number)=>void;attachmentOwner?:string;contestHandoffs?:ReadonlyMap<string,ContestChatHandoff>;setContestContext?:(key:string,handoff:ContestChatHandoff,selected:boolean,segmentId:string|null)=>void;handoffs?:ReadonlyMap<string,ChatHandoff>;resolveDraft?:(handoff:ChatHandoff,keepChat:boolean)=>void;draftStore?:WorkspaceDraftStore;s:Workspace;mutate:(path:string,payload:{[key:string]:unknown},method?:string,progress?:CoachingProgress)=>Promise<Workspace|null>;configure:()=>void};
export default function ChatsWorkspace({s,mutate,onContextReset,configure,draftStore,handoffs,resolveDraft,attachmentOwner,contestHandoffs,setContestContext}:Props){
 const [localDraftStore]=useState(createWorkspaceDraftStore),store=draftStore||localDraftStore;
 const snapshot=useSyncExternalStore(store.subscribe,store.getSnapshot,store.getServerSnapshot);
 const drafts=Object.fromEntries(Object.entries(snapshot).filter(([,d])=>d.kind==='chat').map(([key,d])=>[key.slice(5),'text' in d?d.text:'']));
 const [chats,setChats]=useState<Chat[]>([]),[query,setQuery]=useState(''),[next,setNext]=useState<number|null>(null),[id,setId]=useState(''),[record,setRecord]=useState<ChatRecord>(),[loading,setLoading]=useState(false),[error,setError]=useState(''),[confirmed,setConfirmed]=useState(false),[mobileThread,setMobileThread]=useState(false),[voiceMode,setVoiceMode]=useState(false),[phase,setPhase]=useState('idle'),[transcript,setTranscript]=useState(''),[latestReply,setLatestReply]=useState(''),[renaming,setRenaming]=useState(false),[titleDraft,setTitleDraft]=useState('');
 const [contextDialog,setContextDialog]=useState<'details'|'confirm'>();
 const [resetting,setResetting]=useState(false),[resetError,setResetError]=useState(''),[resetNotice,setResetNotice]=useState('');
 const resetAttempt=useRef<ResetConversation|null>(null),resetInFlight=useRef(false),confirmContext=useRef<HTMLButtonElement>(null),resetAction=useRef<HTMLButtonElement>(null);
 useLayoutEffect(()=>{if(resetError)resetAction.current?.focus({preventScroll:true});},[resetError]);
 const [pickedContext,setPickedContext]=useState<{segmentId:string|null;handoff?:ChatHandoff}|null>();
 const [recoveredVoice,setRecoveredVoice]=useState<{key:string;text:string}>();
 const [preview,setPreview]=useState<{key:string;text:string}|null>(null);
 const [threadError,setThreadError]=useState(''),[earlierError,setEarlierError]=useState(''),[earlierLoading,setEarlierLoading]=useState(false);
 const threadRequest=useRef<AbortController|null>(null),earlierRequest=useRef<AbortController|null>(null);
 const historyAnchor=useRef<{key:string;height:number;top:number}|null>(null);
 const partial=preview?.key===id?preview.text:'';
 const [showTests,setShowTests]=useState(false),[smallScreen,setSmallScreen]=useState(false),[listError,setListError]=useState(''),[fetching,setListing]=useState(true),[atBottom,setAtBottom]=useState(true),[contextOpen,setContextOpen]=useState(false);
 const savedStyle=coachingStyle(s.settings);
 const [styleDraft,setStyleDraft]=useState<{value:CoachingStyle;expected:CoachingStyle}>();
 const [styleStatus,setStyleStatus]=useState<'saving'|'saved'|'error'>();
 const styleSaving=useRef(false);
 const activeSend=snapshot['send:'+id],sending=activeSend?.kind==='send'&&activeSend.pending,anySending=store.pending();
 const mounted=useRef(true),listSequence=useRef(0),listScope=JSON.stringify([query,showTests]),scopeRef=useRef(listScope);
 useLayoutEffect(()=>{scopeRef.current=listScope;},[listScope]);
 const [shownScope,setShownScope]=useState('');
 const listing=shownScope!==listScope||fetching;
 const lastHistoryButton=useRef<HTMLButtonElement|null>(null),newChatButton=useRef<HTMLButtonElement|null>(null),threadHeading=useRef<HTMLHeadingElement|null>(null);
 const audioHost=useRef<HTMLElement>(null);
 const scroll=useRef<HTMLDivElement>(null),input=useRef<HTMLTextAreaElement>(null),stick=useRef(true),active=useRef(id),voice=useRef<ReturnType<typeof voiceCall>|null>(null),respond=useRef<(q:string)=>Promise<string|undefined>>(async()=>undefined);
 useLayoutEffect(()=>{active.current=id;},[id]);
 const dictation=useRef<ReturnType<typeof voiceSession>|null>(null),[dictationPhase,setDictationPhase]=useState('idle'),[dictationPreview,setDictationPreview]=useState('');
 const draft=drafts[id]||'',carried=handoffs?.get(id);
 const attachment=store.attachment(id);
 const fileInput=useRef<HTMLInputElement>(null);
 const preparing=useRef(new Set<string>());
 const [preparingThreads,setPreparingThreads]=useState<ReadonlySet<string>>(()=>new Set());
 const preparingFile=preparingThreads.has(id);
 const attachmentAction=attachment?'Replace file':'Attach file';
 async function addAttachment(file:File){
  const key=id;
  if(!key||loading||unavailableThread||store.pending()||carried?.draft||preparing.current.has(key))return;
  preparing.current.add(key);
  setPreparingThreads(new Set(preparing.current));
  setError('');
  try{
   store.setAttachment(key,await prepareAttachment(file));
   if(active.current===key)setContestSource(undefined);
  }catch(error){
   if(mounted.current&&active.current===key)setError(error instanceof Error?error.message:'Couldn’t prepare the file.');
  }finally{
   preparing.current.delete(key);
   if(mounted.current)setPreparingThreads(new Set(preparing.current));
  }
 }
 const incoming=carried?.draft?carried:undefined;
 const activeHandoff=incoming?undefined:carried;
 const reset=record?.contextReset,segmentId=reset?.id??null;
 const contestThread=isContestChat(id),contest=contestHandoffs?.get(id);
 const contestSelected=Boolean(contest?.selected&&contest.segmentId===segmentId);
 const [contestSource,setContestSource]=useState<{handoff:ContestChatHandoff;segmentId:string|null}>();
 const contestSourceSelected=Boolean(contestSelected&&contestSource?.handoff===contest&&contestSource?.segmentId===segmentId&&!attachment);
 const savedContext=contestThread?undefined:!reset&&activeHandoff?.includeContext===false?undefined:record?.snapshot;
 const currentContext=contestThread?undefined:activeHandoff?.context;
 const offeredTask=contestThread?undefined:s.tasks.find(task=>task.id===activeHandoff?.taskId&&task.track==='dsa');
 const useOfferedContext=pickedContext===undefined?Boolean(reset&&activeHandoff?.contextSegmentId===segmentId&&activeHandoff.includeContext):
  pickedContext?.segmentId===segmentId&&pickedContext.handoff===activeHandoff;
 const canOfferContext=Boolean(reset&&(currentContext||offeredTask));
 const selectedContext=reset?(useOfferedContext?currentContext:undefined)||savedContext:
  activeHandoff?.preferSavedContext?savedContext||currentContext:currentContext||savedContext;
 const historical=reset?record?.messages.filter(message=>message.contextSegmentId!==segmentId):record?.messages;
 const currentMessages=reset?record?.messages.filter(message=>message.contextSegmentId===segmentId):undefined;
 const hasSessionKey=useGeminiSession(),ready=Boolean(s.settings.aiConsent&&hasSessionKey);
 const unavailableThread=Boolean(threadError&&!record);
 function cancelReads(){threadRequest.current?.abort();earlierRequest.current?.abort();threadRequest.current=null;earlierRequest.current=null;historyAnchor.current=null;}
 async function openThread(key:string,focus=false){
  if(!mounted.current||active.current!==key)return;
  threadRequest.current?.abort();const controller=new AbortController();threadRequest.current=controller;setLoading(true);setThreadError('');
  const current=()=>mounted.current&&active.current===key&&threadRequest.current===controller&&!controller.signal.aborted;
  try{await read(key,undefined,controller.signal);if(current()&&focus)input.current?.focus({preventScroll:true});}catch(e){if(current())setThreadError(e instanceof Error?e.message:'Conversation could not load.');}
  finally{if(current()){setLoading(false);threadRequest.current=null;}}
 }
 async function earlier(){
  if(!mounted.current||active.current!==id||earlierRequest.current||!record?.before)return;
  const key=id,controller=new AbortController();earlierRequest.current=controller;setEarlierLoading(true);setEarlierError('');stick.current=false;
  const current=()=>mounted.current&&active.current===key&&earlierRequest.current===controller&&!controller.signal.aborted;
  try{await read(key,record.before,controller.signal);}catch(e){if(current())setEarlierError(e instanceof Error?e.message:'Earlier messages could not load.');}
  finally{if(current()){setEarlierLoading(false);earlierRequest.current=null;}}
 }
 function choose(key:string){if(key===active.current){setMobileThread(true);return;}cancelReads();active.current=key;setLoading(true);setThreadError('');setEarlierError('');setEarlierLoading(false);setContextOpen(false);setContextDialog(undefined);setResetError('');setResetNotice('');setRecoveredVoice(undefined);setPickedContext(undefined);setContestSource(undefined);setAtBottom(true);dictation.current?.dispose();setDictationPhase('idle');setDictationPreview('');voice.current?.end();setVoiceMode(false);setPhase('idle');voiceFeedback(audioHost.current,'idle',0);setTranscript('');setId(key);setRecord(undefined);setError('');setConfirmed(false);setRenaming(false);setMobileThread(true);setLatestReply('');stick.current=true;const url=new URL(location.href);url.searchParams.set('chat',key);history.replaceState(null,'',url);}
 function fresh(focus=true){choose('chat:'+crypto.randomUUID());if(focus)requestAnimationFrame(()=>input.current?.focus());}
 async function list(offset=0,signal?:AbortSignal){
  const scope=JSON.stringify([query,showTests]);if(!mounted.current||scope!==scopeRef.current)return;
  const sequence=++listSequence.current,current=()=>mounted.current&&!signal?.aborted&&scope===scopeRef.current&&sequence===listSequence.current;
  setListing(true);setListError('');
  try{const r=await fetch('/api/chats?q='+encodeURIComponent(query)+'&tests='+(showTests?'show':'hide')+'&offset='+offset,{signal}),data=await r.json() as {chats:Chat[];next:number|null;error?:string};if(!r.ok)throw new Error(data.error);if(current()){setChats(previous=>offset?[...previous,...data.chats]:data.chats);setNext(data.next);setShownScope(scope);}}
  catch(e){if(current()){if(shownScope!==scope){setChats([]);setNext(null);}setShownScope(scope);setListError(e instanceof Error?e.message:'Saved chats could not load.');}}
  finally{if(current())setListing(false);}
 }
 async function read(key:string,before?:string,signal?:AbortSignal){
  const r=await fetch('/api/chats?thread='+encodeURIComponent(key)+(before?'&before='+encodeURIComponent(before):''),{signal});
  const data=await r.json() as ChatRecord&{error?:string};
  if(!r.ok){if(r.status===404&&(key.startsWith('chat:')||isContestChat(key)||handoffs?.has(key)&&!record))return;throw new Error(data.error);}
  if(!mounted.current||active.current!==key||signal?.aborted)return;
  if(before)historyAnchor.current={key,height:scroll.current?.scrollHeight||0,top:scroll.current?.scrollTop||0};
  setRecord(old=>{
   if(!old)return data;
   const page=before?[...data.messages,...old.messages]:[...old.messages,...data.messages];
   const latest=data.revision<old.revision?old:data;
   return {...latest,before:before?data.before:old.before,
    messages:[...new Map(page.map(message=>[message.id,message])).values()].sort((a,b)=>a.timestamp.localeCompare(b.timestamp)),
    attemptEvidence:{...old.attemptEvidence,...data.attemptEvidence}};
  });
 }
 useEffect(()=>{const controller=new AbortController(),timer=setTimeout(()=>{void list(0,controller.signal).catch(e=>{if(e.name!=='AbortError')setError(e.message);});},180);return()=>{clearTimeout(timer);controller.abort();};},[query,showTests,s.revision]);
 useEffect(()=>{mounted.current=true;const key=new URL(location.href).searchParams.get('chat');if(key){choose(key);}else fresh(false);return()=>{mounted.current=false;cancelReads();voice.current?.dispose();dictation.current?.dispose();};},[]);
 useEffect(()=>{
  const key=new URL(location.href).searchParams.get('chat');
  if(key&&(handoffs?.has(key)||contestHandoffs?.has(key)))choose(key);
 },[handoffs,contestHandoffs]);
 useEffect(()=>{if(!id)return;void openThread(id);return()=>threadRequest.current?.abort();},[id,s.revision,Boolean(carried)]);
 useEffect(()=>{const media=matchMedia('(max-width:640px)'),update=()=>setSmallScreen(media.matches);update();media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);
 useEffect(()=>{if((smallScreen||contestThread)&&mobileThread)requestAnimationFrame(()=>threadHeading.current?.focus({preventScroll:true}));},[smallScreen,mobileThread,id,contestThread]);
 useEffect(()=>{if(input.current){input.current.style.height='auto';input.current.style.height=Math.min(input.current.scrollHeight,144)+'px';}},[draft,id]);
 useLayoutEffect(()=>{const anchor=historyAnchor.current,node=scroll.current;if(!anchor||!node||anchor.key!==id||active.current!==id)return;historyAnchor.current=null;node.scrollTop=anchor.top+node.scrollHeight-anchor.height;setAtBottom(node.scrollHeight-node.scrollTop-node.clientHeight<80);},[record?.messages,id]);
 useEffect(()=>{if(stick.current&&scroll.current)scroll.current.scrollTop=scroll.current.scrollHeight;},[record?.messages.length,segmentId,sending]);
 useEffect(()=>{const node=scroll.current;if(!node)return;const observer=new ResizeObserver(()=>{if(stick.current){node.scrollTop=node.scrollHeight;setAtBottom(true);}});observer.observe(node);if(node.firstElementChild)observer.observe(node.firstElementChild);return()=>observer.disconnect();},[id,voiceMode]);
 function acknowledgeReset(key:string,contextReset:ConversationReset,revision:number){
  onContextReset?.(key,contextReset,revision);
  if(active.current!==key)return;
  setRecord(old=>old&&revision>=old.revision&&old.contextReset?.id!==contextReset.id?
   {...old,revision,contextReset,snapshot:undefined,taskId:undefined}:old);
  setPickedContext(null);setContestSource(undefined);setContextOpen(false);setConfirmed(false);
 }
 function closeContext(){setContextDialog(undefined);setResetError('');}
 async function startFresh(){
  const anchor=record?.messages.at(-1),key=id;
  if(!anchor||resetInFlight.current)return;
  const existing=resetAttempt.current;
  const request=existing?.conversationId===key&&existing.expectedSegmentId===segmentId?existing:
   {conversationId:key,anchorMessageId:anchor.id,expectedSegmentId:segmentId,requestId:crypto.randomUUID()};
  resetAttempt.current=request;resetInFlight.current=true;
  setResetting(true);setResetError('');setResetNotice('');
  try{
   const r=await fetch('/api/chats/context',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request),signal:AbortSignal.timeout(15000)});
   const data=await r.json() as {revision:number;contextReset:ConversationReset|null;code?:string;error?:string};
   if(!mounted.current||active.current!==key)return;
   if(data.contextReset&&(r.ok||data.code==='conversation_context_changed')){
    cancelReads();setLoading(false);setEarlierLoading(false);
    acknowledgeReset(key,data.contextReset,data.revision);
   }
   if(!r.ok){
    if(data.code==='conversation_context_changed'){
     resetAttempt.current=null;setContextDialog('details');
     setResetError('This conversation was updated elsewhere. Review its context before starting fresh again.');
    }else setResetError(data.error||'Starting fresh failed. Try again.');
    return;
   }
   resetAttempt.current=null;stick.current=true;setResetNotice('Orby started fresh in this conversation.');closeContext();
  }catch{
   if(mounted.current&&active.current===key)setResetError('We could not confirm the reset. Try again to check it safely.');
  }finally{
   resetInFlight.current=false;if(mounted.current)setResetting(false);
  }
 }
 async function send(allowSolution=false,spoken?:string){const inputSource=spoken!==undefined?'voice':store.chat(id)?.source||'typed';const text=(spoken??draft).trim();if(!text||store.pending()||loading||unavailableThread||incoming||resetInFlight.current||preparing.current.has(id))return;if(text.length>6000){setError('Messages can contain up to 6,000 characters. Shorten your draft to send it.');return;}if(!ready){configure();return;}if(inferHelpIntent(text)==='solution'&&!allowSolution){setConfirmed(true);if(spoken){store.setChat(id,text,'voice');}return;}setError('');stick.current=true;const key=id,rawDraft=draft;const {capturedAt,...savedContextPayload}=savedContext||{};
  const context=reset?(useOfferedContext?currentContext:undefined):selectedContext===savedContext&&savedContext?savedContextPayload:selectedContext;
  const attached=spoken===undefined?attachment:undefined;
  const {code,visibleCode,line,column,...problemContext}=context||{};
  const contestReview=contestSelected&&contest?{id:contest.id,attemptId:contest.candidate.attemptId,includeSource:contestSourceSelected}:undefined;
  const payload={text,contestReview,attachment:attached?{id:attached.id}:undefined,intent:'auto',inputSource,interactionMode:inputSource==='voice'&&voiceMode?'voice':'text',conversationId:key,contextSegmentId:segmentId,includeContext:contestThread?contestSelected:reset?useOfferedContext:undefined,taskId:contestThread?undefined:reset?(useOfferedContext?offeredTask?.id:undefined):activeHandoff?.includeContext===false?undefined:activeHandoff?.taskId??record?.taskId,context:attached&&context?problemContext:context,fullSolution:allowSolution};const requestId=store.beginSend(key,coachingSendSignature(payload));if(!requestId)return;let acknowledged=false,receivedPreview=false;
  try{
   const wireAttachment=attached?await attachmentInput(attached):undefined;
   const localSave=attached&&attachmentOwner?rememberAttachment(attachmentOwner,attached).then(()=>true,()=>false):undefined;
   const result=await mutate('coach',{...payload,attachment:wireAttachment,requestId},'POST',{onText:text=>{receivedPreview=true;if(mounted.current)setPreview({key,text});}});
   if(!result)throw new Error('We could not confirm this send. Your draft is preserved. Retry the same question to check it safely.');
   const outcome=(result as Workspace&{coachingResult?:{replyId?:string;pendingReason?:string}}).coachingResult;
   const reply=result.messages.find(m=>m.id===outcome?.replyId);
   acknowledged=Boolean(reply);
   if(acknowledged&&active.current===key)setContestSource(undefined);
   if(spoken===undefined&&acknowledged){
    store.sentChat(key,rawDraft,inputSource);
    if(attached)store.sentAttachment(key,attached.id);
   }
   if(active.current===key)setConfirmed(false);
   if(!reply&&mounted.current&&active.current===key)setError(attached?(outcome?.pendingReason||'Orby did not finish answering.')+' Your file is still attached. Send again to retry.':outcome?.pendingReason||'Question saved. Send it again from an active session to retry.');
   if(mounted.current&&active.current===key){
    setLatestReply(receivedPreview?'':reply?.id||'');
    await read(key).catch(e=>{if(mounted.current&&active.current===key)setError(e instanceof Error?e.message:'Saved messages could not refresh.');});
   }
   if(mounted.current)void list().catch(()=>{});
   const cached=localSave?await localSave:true;
   if(!reply)return;
   if(!cached&&mounted.current&&active.current===key)setError('The reply was saved. This browser couldn’t keep a local copy of the attachment.');
   return reply.text;
  }catch(e){if(mounted.current&&active.current===key){
   if(e instanceof CoachingContextChanged){
    if(e.contextReset){
     cancelReads();setEarlierLoading(false);
     acknowledgeReset(key,e.contextReset,e.revision??record?.revision??0);
    }
    if(spoken!==undefined){
     if(store.chat(key)?.text.trim())setRecoveredVoice({key,text});
     else store.setChat(key,text,'voice');
     voice.current?.end();setVoiceMode(false);setPhase('idle');
    }
    setError(contextChangedMessage);await openThread(key);
   }else setError(e instanceof Error?e.message:'Connection interrupted. Your draft is preserved.');
  }}finally{if(mounted.current)setPreview(null);store.finishSend(key,requestId,acknowledged);}}
 useLayoutEffect(()=>{respond.current=async q=>{const text=await send(false,q);return text?spokenResponse(text):undefined;};});
 function call(){if(!ready){configure();return;}dictation.current?.dispose();setDictationPhase('idle');setVoiceMode(true);setError('');voice.current?.dispose();voice.current=voiceCall({onNotice:setError,...naturalVoice({request:requestSpeech,warmup:signal=>requestSpeech({prepare:true},signal),onNotice:setError}),respond:q=>respond.current(q),onState:(p,l)=>{setPhase(p);voiceFeedback(audioHost.current,p,l);},onTranscript:(final,partial)=>setTranscript(final+(partial?' '+partial:'')),onError:setError,transcribe:async payload=>{const r=await fetch('/api/voice',{method:'POST',headers:{'Content-Type':'application/json',...geminiSessionHeaders()},body:JSON.stringify(payload),redirect:'error'}),data=await r.json() as {ok?:boolean;text?:string;error?:string};return r.ok?data:{ok:false,error:data.error};}});void voice.current.start(true);}
 function dictateMessage(){
  if(!ready){configure();return;}
  if(['listening','calibrating'].includes(dictationPhase)){dictation.current?.stop();return;}
  const key=id;setError('');setDictationPreview('');dictation.current?.dispose();
  dictation.current=voiceSession({onNotice:setError,onState:(p,l)=>{setDictationPhase(p);voiceFeedback(audioHost.current,p,l);},onTranscript:(final,partial)=>{if(active.current!==key)return;setDictationPreview(partial);if(final){store.setChat(key,[store.chat(key)?.text,final].filter(Boolean).join(' '),'dictation');}},onError:setError,transcribe:async payload=>{const r=await fetch('/api/voice',{method:'POST',headers:{'Content-Type':'application/json',...geminiSessionHeaders()},body:JSON.stringify(payload),redirect:'error'});return await r.json();},onTurnEnd:()=>{setDictationPhase('idle');input.current?.focus();}});void dictation.current.start(true);
 }
 async function rename(){const key=id;try{const result=await mutate('chats',{conversationId:key,title:titleDraft.trim()},'PATCH');if(!result)throw new Error('Title could not be saved. Your edit is preserved.');if(active.current===key){setRecord(old=>old?{...old,title:result.chatTitles?.[key]||titleDraft.trim()}:old);setRenaming(false);}await list();}catch(e){setError(e instanceof Error?e.message:'Title could not be saved.');}}
 const currentChats=shownScope===listScope?chats:[];
 const visibleChats=[...Object.entries(drafts).filter(([key,text])=>text.trim()&&!currentChats.some(c=>c.id===key)&&(!query||text.toLowerCase().includes(query.toLowerCase()))).map(([key,text])=>({id:key,title:contestChatTitle(key)||'Draft · '+text.slice(0,70),preview:'Not sent yet',updatedAt:'',count:0,pending:false,problemUrl:undefined,isTest:false})),...currentChats.filter(chat=>showTests||!chat.isTest)];
 const character=phase==='speaking'?'speaking':phase==='listening'?'listening':sending||phase==='thinking'||phase==='transcribing'||dictationPhase==='transcribing'?'thinking':dictationPhase==='listening'?'listening':error?'uncertain':'attentive';
 const hasMessages=Boolean(record?.messages.length||partial||sending),threadVisible=!smallScreen||mobileThread;
 const groups=new Map<string,typeof visibleChats>();
 for(const chat of visibleChats){
  const date=chat.updatedAt?new Date(chat.updatedAt):null,today=new Date();today.setHours(0,0,0,0);
  const yesterday=new Date(today);yesterday.setDate(today.getDate()-1);
  const label=!date?'Drafts':date>=today?'Today':date>=yesterday?'Yesterday':date.toLocaleDateString('en-IN',{month:'long',year:'numeric'});
  groups.set(label,[...(groups.get(label)||[]),chat]);
 }
 function backToHistory(){setMobileThread(false);requestAnimationFrame(()=>(lastHistoryButton.current||newChatButton.current)?.focus());}
 function jumpToLatest(){stick.current=true;setAtBottom(true);scroll.current?.scrollTo({top:scroll.current.scrollHeight,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});}
 function prompt(text:string){store.setChat(id,text);input.current?.focus();}
 async function saveStyle(){
  if(!styleDraft||styleDraft.expected!==savedStyle||styleSaving.current)return;
  styleSaving.current=true;
  setStyleStatus('saving');
  try{
   const result=await mutate('workspace',{preferenceEdit:{kind:'coaching-style',...styleDraft}},'PATCH');
   if(result){
    setStyleDraft(undefined);
    setStyleStatus('saved');
   }else setStyleStatus('error');
  }catch{
   setStyleStatus('error');
  }finally{
   styleSaving.current=false;
  }
 }
 const provider=selectedContext?.problemUrl?.includes('leetcode.com')?'leetcode':selectedContext?.problemUrl?.includes('codeforces.com')?'codeforces':null;
 return <section ref={audioHost} className="orby-room" data-thread-open={mobileThread} aria-label="Orby conversations">
  <aside className="room-history" aria-label="Saved conversations" aria-hidden={smallScreen&&mobileThread} inert={smallScreen&&mobileThread}>
   <header className="room-history-head"><h1>Conversations</h1><button ref={newChatButton} className="room-icon room-new" aria-label="New conversation" title="New conversation" onClick={()=>fresh()}><Plus size={19}/></button></header>
   <label className="room-find"><Search size={16}/><input aria-label="Search saved conversations" placeholder="Search conversations" value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <div className="room-history-scroll" aria-busy={listing}>
    {listError&&<div className="room-list-error" role="alert"><p>{listError}</p><button className="room-link" onClick={()=>void list()}>Try again <RefreshCw size={13}/></button></div>}
    {[...groups].map(([label,items])=><section className="room-history-group" key={label}><h2>{label}</h2>{items.map(chat=><button className="room-chat-row" key={chat.id} aria-current={id===chat.id?'page':undefined} onClick={e=>{lastHistoryButton.current=e.currentTarget;choose(chat.id);}}>
     <span className="room-chat-title">{chat.title}</span><span className="room-chat-preview">{chat.preview}</span>
     <span className="room-chat-meta">{chat.problemUrl?.includes('leetcode.com')?<PlatformIcon provider="leetcode" size={13}/>:chat.problemUrl?.includes('codeforces.com')?<PlatformIcon provider="codeforces" size={13}/>:chat.isTest?<FlaskConical size={13}/>:<MessageSquare size={13}/>}<span>{chat.updatedAt?new Date(chat.updatedAt).toLocaleDateString('en-IN',{day:'numeric',month:'short'}):'Unsent draft'}</span>{chat.pending&&<span className="room-pending">Pending</span>}</span>
    </button>)}</section>)}
    {listing&&!visibleChats.length&&<p className="room-history-empty" role="status">Loading your conversations…</p>}
    {!listing&&!listError&&!visibleChats.length&&<div className="room-history-empty"><MessageSquare size={22}/><p>{query?'No conversations match.':'Your saved conversations will appear here.'}</p>{query&&<button className="room-link" onClick={()=>setQuery('')}>Clear search</button>}</div>}
    {shownScope===listScope&&next!==null&&<button className="room-load" disabled={listing} onClick={()=>void list(next)}>{listing?'Loading…':'More conversations'}<ChevronDown size={14}/></button>}
   </div>
   <footer className="room-history-foot">
    <details className="room-history-options">
     <summary><SlidersHorizontal size={15} aria-hidden="true"/>Conversation options<ChevronDown size={14} aria-hidden="true"/></summary>
     <div className="room-history-options-panel" role="group" aria-label="Conversation options">
      <form className="room-style" onSubmit={event=>{event.preventDefault();void saveStyle();}}>
       <label>Coaching style
        <select value={styleDraft?.value??savedStyle} disabled={styleStatus==='saving'} onChange={event=>{
         const value=coachingStyles.find(style=>style===event.target.value);
         if(!value)return;
         setStyleDraft(value===savedStyle?undefined:{value,expected:savedStyle});
         setStyleStatus(undefined);
        }}>
         <option value="default">Orby’s usual style</option>
         <option value="example">Small example first</option>
         <option value="question">Guiding question first</option>
        </select>
       </label>
       {styleDraft&&<div className="room-style-actions">
        <button className="button secondary" type="submit" disabled={styleStatus==='saving'||styleDraft.expected!==savedStyle}>{styleStatus==='saving'?'Saving…':'Save style'}</button>
        <button className="room-link" type="button" disabled={styleStatus==='saving'} onClick={()=>{setStyleDraft(undefined);setStyleStatus(undefined);}}>Use saved style</button>
       </div>}
       {styleDraft&&styleDraft.expected!==savedStyle?<p role="alert">The saved style changed. Use it or choose a style again.</p>:styleStatus==='error'?<p role="alert">Couldn’t save your style. Your choice is still here.</p>:styleStatus==='saved'?<p role="status">Coaching style saved.</p>:null}
      </form>
      <button className="room-test-toggle" aria-pressed={showTests} onClick={()=>setShowTests(v=>!v)}><FlaskConical size={14}/>Show test chats{showTests&&<Check size={14}/>}</button>
     </div>
    </details>
   </footer>
  </aside>
  <div className="room-thread" aria-hidden={smallScreen&&!mobileThread} inert={smallScreen&&!mobileThread}>
   <header className="room-thread-head">
    <button className="room-icon room-back" aria-label="Back to conversations" onClick={backToHistory}><ChevronLeft size={20}/></button>
    <span className="room-avatar"><OrbyMark state={character}/></span>
    <div className="room-thread-title">{renaming?<form className="room-rename" onSubmit={e=>{e.preventDefault();void rename();}}><input autoFocus aria-label="Conversation title" value={titleDraft} maxLength={100} onChange={e=>setTitleDraft(e.target.value)}/><button className="room-icon" aria-label="Save title" disabled={!titleDraft.trim()}><Check size={18}/></button><button type="button" className="room-link" onClick={()=>setRenaming(false)}>Cancel</button></form>:<><h2 ref={threadHeading} tabIndex={-1}>{record?.title||contest?.title||contestChatTitle(id)||selectedContext?.title||'Orby'}</h2><span>{contestThread?'Post-contest coaching':record?.snapshot?'Your code. Your conversation.':'Your coding companion'}</span></>}</div>
    {record&&!renaming&&<button className="room-icon" aria-label="Rename conversation" title="Rename conversation" onClick={()=>{setTitleDraft(record.title);setRenaming(true);}}><Pencil size={16}/></button>}
    {record&&!renaming&&<button className="room-link room-context-settings" onClick={()=>{setContextDialog('details');setResetError('');}}>Conversation context</button>}
   </header>
   {contextDialog&&<Dialog title="Conversation context" beforeClose={()=>!resetInFlight.current} onClose={closeContext}>
    {contextDialog==='details'?<>
     <p>Orby can use messages and coding context shared in the current part of this conversation in its next reply.</p>
     <div className="dialog-actions"><button ref={resetAction} className="button secondary" onClick={()=>{setContextDialog('confirm');setResetError('');requestAnimationFrame(()=>confirmContext.current?.focus());}}>Start fresh here</button></div>
    </>:<>
     <p>Orby will start with your next message. Earlier messages and files will stay in this conversation.</p>
     <div className="dialog-actions"><button ref={confirmContext} className="button secondary" disabled={resetting} onClick={closeContext}>Cancel</button><button ref={resetAction} className="button primary" aria-disabled={resetting} onClick={()=>void startFresh()}>{resetting?'Starting fresh…':'Start fresh here'}</button></div>
    </>}
    {resetError&&<p className="room-error" role="alert">{resetError}</p>}
   </Dialog>}
   {voiceMode?<div className="room-call" data-phase={phase}><div className="room-call-character">{threadVisible&&<Orby state={character}/>}</div><div className="voice-wave" aria-hidden="true">{Array.from({length:7},(_,i)=><i key={i}/>)}</div><h2>{{calibrating:'Getting your microphone ready',listening:'I’m listening',thinking:'Thinking with you',transcribing:'Making sense of your words',speaking:'Here’s what I see',paused:'Call paused'}[phase]||'Starting your call'}</h2><p aria-live="polite">{transcript||'Speak naturally. A pause sends your turn.'}</p><div className="room-call-controls"><button className="button secondary" disabled={['calibrating','thinking','transcribing'].includes(phase)} onClick={()=>phase==='listening'?voice.current?.finish():void voice.current?.interrupt()}>{phase==='listening'?'Finish now':phase==='speaking'?'Interrupt & speak':phase==='paused'?'Resume listening':'Please wait'}</button><button className="button secondary" onClick={()=>{voice.current?.end();setVoiceMode(false);setPhase('idle');}}>End call</button></div>{phase==='paused'&&<button className="room-link" onClick={call}>Retry microphone</button>}</div>:<div className="room-reading-area">
    <div className="room-transcript" ref={scroll} onScroll={()=>{const n=scroll.current;if(n){stick.current=n.scrollHeight-n.scrollTop-n.clientHeight<80;setAtBottom(stick.current);}}} aria-label="Conversation messages" tabIndex={0}>
     <div className={'room-message-column'+(!hasMessages?' is-empty':'')}>
      {record?.before&&<button className="room-earlier" disabled={earlierLoading} aria-busy={earlierLoading} onClick={()=>void earlier()}>{earlierLoading?'Loading earlier messages…':'Load earlier messages'} <ChevronUpIcon/></button>}
      {earlierError&&<p className="room-history-error" role="alert">Earlier messages could not load. {earlierError} Use “Load earlier messages” to try again.</p>}
      {threadError&&<div className="room-thread-error" role="alert"><h3>{record?'Conversation could not refresh':'Conversation could not open'}</h3><p>{threadError}</p><p>{record?'Your loaded messages are still here.':'Your draft is kept here. Load this conversation before sending so Orby has the right context.'}</p><button className="room-link" disabled={loading} onClick={()=>void openThread(id,true)}>{loading?'Trying again…':'Retry conversation'} <RefreshCw size={14}/></button></div>}
      {loading&&!record&&<div className="room-loading" role="status"><OrbyMark state="thinking"/><p>Opening conversation…</p></div>}
      {!loading&&!threadError&&!hasMessages&&(contestThread?<div className="room-welcome"><h2>Work through your approach</h2><p>Share what you tried so Orby can help you choose one next check.</p></div>:<div className="room-welcome"><div className="room-welcome-character">{threadVisible&&<Orby state={character}/>}</div><span className="room-welcome-kicker">A little clarity, beside your code.</span><h2>What are we working on?</h2><p>Talk through an idea, untangle a bug, or pick up where you left off.</p><div className="room-starters"><button onClick={()=>prompt('Help me reason through my approach.')}><Code2 size={16}/>Think through an approach <ArrowUpRight size={15}/></button><button onClick={()=>prompt('Help me understand what changed between my attempts.')}><RefreshCw size={16}/>Review my attempts <ArrowUpRight size={15}/></button></div></div>)}
      {[historical,currentMessages].map((messages,index)=><Fragment key={index}>
       {index===1&&reset&&<div className="room-reset-divider" role="separator" aria-label="Orby started fresh here"><span aria-hidden="true">Orby started fresh here</span><time dateTime={reset.at} aria-hidden="true">{new Date(reset.at).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})}</time></div>}
       {messages?.map(message=><article key={message.id} className={'room-message '+message.role} aria-label={message.role==='user'?'Your message':'Orby’s response'}>
        <div className="room-message-label">{message.role==='assistant'&&<OrbyMark state="attentive"/>}{message.role==='user'?'You':'Orby'}</div>
        <div className="room-message-body">{message.role==='assistant'?<><LearningResponse text={message.text} animate={message.id===latestReply&&!sending}/><SavedAttempts message={message} evidence={record?.attemptEvidence}/></>:<><p>{message.text}</p>{message.excerpt&&<details className="room-saved-excerpt"><summary>Attached excerpt</summary><pre>{message.excerpt}</pre></details>}{message.attachment&&<SavedAttachment owner={attachmentOwner} file={message.attachment}/>}</>}</div>
        {message.pending&&<small className="room-message-pending">{reset&&index===0?olderQuestionMessage:message.attachment?'Saved · attachment replies can be retried from the composer':'Saved · waiting for a response'}</small>}
       </article>)}
      </Fragment>)}
      {sending&&partial&&<article className="room-message assistant" aria-label="Orby’s answer in progress"><div className="room-message-label"><OrbyMark state="attentive"/>Orby <small role="status">Receiving answer…</small></div><div className="room-message-body orby-stream-preview" aria-live="off">{partial}</div></article>}
      {sending&&!partial&&<div className="room-thinking" role="status"><OrbyMark state="thinking"/><span>Thinking with your context<span className="room-thinking-dots" aria-hidden="true">…</span></span></div>}
     </div>
    </div>
    {!atBottom&&hasMessages&&<button className="room-jump" onClick={jumpToLatest}><ArrowDown size={15}/>Latest messages</button>}
   </div>}
   <footer className="room-composer-area"><div className="room-composer-column">
    <div className="room-reset-status" role="status">{resetNotice}</div>
    {recoveredVoice?.key===id&&<div className="incoming-context"><p>Your call transcript is ready to send.</p><button className="text-button" onClick={()=>{store.setChat(id,[draft,recoveredVoice.text].filter(Boolean).join('\n'),'voice');setRecoveredVoice(undefined);}}>Add to draft</button></div>}
    {incoming&&<div className="incoming-context" role="status">
     <p>This chat already has a draft. Choose which question to continue here.</p>
     <button className="text-button" onClick={()=>{store.setChat(id,incoming.draft,incoming.source);resolveDraft?.(incoming,false);}}>Use quick ask draft</button>
     <button className="text-button" onClick={()=>resolveDraft?.(incoming,true)}>Keep chat draft</button>
    </div>}
    {contest&&<div className="incoming-context room-contest-context">
     <p><strong>{contest.candidate.title}</strong> · {contest.candidate.verdict.toLowerCase().replace(/_/g,' ')} · <time dateTime={contest.candidate.date}>{new Date(contest.candidate.date).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'})}</time></p>
     <label><input type="checkbox" checked={contestSelected} disabled={loading||anySending||resetting} onChange={event=>{setContestSource(undefined);setContestContext?.(id,contest,event.target.checked,segmentId);}}/> Use contest context</label>
     {contestSelected&&<>
      <p>Shares saved contest counts and this attempt’s verdict and date{contest.candidate.hasStatement?', plus the saved problem statement':''}.</p>
      {contest.candidate.hasSource&&!attachment&&<label><input type="checkbox" checked={contestSourceSelected} disabled={anySending||resetting} onChange={event=>setContestSource(event.target.checked?{handoff:contest,segmentId}:undefined)}/> Include saved submission code</label>}
     </>}
    </div>}
    {canOfferContext&&<div className="room-context-offer"><span>{currentContext?.title||offeredTask?.title||'Coding context'}</span><button className="room-link" aria-pressed={useOfferedContext} onClick={()=>setPickedContext(useOfferedContext?null:{segmentId,handoff:activeHandoff})}>{useOfferedContext?'Context selected':'Use this context'}</button></div>}
    {selectedContext&&<Collapsible.Root open={contextOpen} onOpenChange={setContextOpen} className="room-context"><Collapsible.Trigger className="room-context-trigger">{provider?<PlatformIcon provider={provider} size={14}/>:<Code2 size={14}/>}<span>{selectedContext.title||'Saved coding context'}</span><span className="room-context-caption">Saved context</span><ChevronDown size={14}/></Collapsible.Trigger><Collapsible.Panel className="room-context-panel"><div className="room-context-details"><p>{savedContext?.capturedAt&&selectedContext===savedContext?'Captured '+new Date(savedContext.capturedAt).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'}):currentContext&&selectedContext===currentContext?'From the current problem.':'Saved with this conversation.'} · {selectedContext.code?'Code snapshot available':'No code snapshot'}</p><p>Refresh context from the extension for current editor changes.</p>{selectedContext.problemUrl&&<a href={selectedContext.problemUrl} target="_blank" rel="noreferrer">Open problem <ArrowUpRight size={14}/></a>}</div></Collapsible.Panel></Collapsible.Root>}
    {error&&<p role="alert" className="room-error">{error}</p>}
    {confirmed&&<div className="room-confirm"><p>Reveal a full solution? This help will be recorded.</p><div><button className="room-link" onClick={()=>void send(true)}>Reveal solution</button><button className="room-link" onClick={()=>setConfirmed(false)}>Keep writing</button></div></div>}
    {anySending&&!sending&&<p className="room-dictation" role="status">Another conversation is sending. Your draft stays here.</p>}
    {!ready&&<button className="room-link room-setup" onClick={configure}>{hasSessionKey?'Enable coaching':'Add a session key'} <ArrowUpRight size={14}/></button>}
    {!voiceMode&&dictationPhase!=='idle'&&<p className="room-dictation" role="status">{dictationPreview||(dictationPhase==='calibrating'?'Getting your microphone ready…':dictationPhase==='transcribing'?'Transcribing your words…':dictationPhase==='error'?'Dictation paused':'Listening — words appear after a pause.')}</p>}
    {!voiceMode&&<form className="room-compose" onSubmit={event=>{event.preventDefault();void send();}}>
     <div className="room-file-status" role="status" aria-atomic="true">{preparingFile?'Preparing file…':attachment?attachment.name+' attached.':''}</div>
     {attachment&&<div className="room-file-card">
      {attachment.blob.type.startsWith('image/')?<AttachmentPreview blob={attachment.blob} name={attachment.name} compact/>:<FileText size={20} aria-hidden="true"/>}
      <strong className="room-file-name" title={attachment.name}>{attachment.name}</strong>
      <button className="room-icon" type="button" aria-label="Remove file" title="Remove file" disabled={anySending||preparingFile} onClick={()=>{store.setAttachment(id);input.current?.focus();}}><X size={17}/></button>
     </div>}
     <textarea ref={input} rows={1} aria-label="Message Orby" maxLength={6000} placeholder={contestThread?'Describe your approach':'What’s on your mind?'} value={draft} onChange={event=>{if(incoming)resolveDraft?.(incoming,true);store.setChat(id,event.target.value);setConfirmed(false);}} onPaste={event=>{
      const screenshot=Array.from(event.clipboardData.files).find(file=>file.type.startsWith('image/'));
      if(screenshot&&!anySending&&!incoming){event.preventDefault();void addAttachment(screenshot);}
     }} onKeyDown={event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.nativeEvent.isComposing){event.preventDefault();void send();}}}/>
     <div className="room-compose-bar">
      <input ref={fileInput} type="file" aria-label="Choose attachment" hidden onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)void addAttachment(file);}}/>
      <button className="room-compose-attach" type="button" disabled={!id||Boolean(incoming)||anySending||preparingFile||loading||unavailableThread} onClick={()=>fileInput.current?.click()}><Paperclip size={17} aria-hidden="true"/>{preparingFile?'Preparing file…':attachmentAction}</button>
      <div className="room-compose-tools">
       <button className="room-icon" type="button" aria-label={['listening','calibrating'].includes(dictationPhase)?'Finish dictation':'Dictate message'} title="Dictate a message" aria-pressed={['listening','calibrating'].includes(dictationPhase)} onClick={dictateMessage} disabled={Boolean(incoming)||!ready||loading||unavailableThread||anySending||dictationPhase==='transcribing'}>{['listening','calibrating'].includes(dictationPhase)?<span className="voice-input-wave">{Array.from({length:5},(_,i)=><i key={i}/>)}</span>:<Mic size={18}/>}</button><button className="room-icon" type="button" aria-label="Start voice call" title="Talk with Orby" onClick={call} disabled={Boolean(incoming)||!ready||loading||unavailableThread||anySending||dictationPhase==='transcribing'}><AudioLines size={18}/></button>
       <button className="room-send" aria-label="Send message" title="Send message" disabled={Boolean(incoming)||!draft.trim()||anySending||loading||unavailableThread||preparingFile}><ArrowUp size={20}/></button>
      </div>
     </div>
    </form>}
    <div className="room-composer-note"><span>{attachment&&!voiceMode?'Sending shares the file with Gemini. Your copy stays in this browser.':'Drafts stay as you navigate.'}</span><span>{voiceMode?'A pause sends your turn automatically':'Enter to send · Shift + Enter for a new line'}</span></div>
   </div></footer>
  </div>
 </section>;
}
function ChevronUpIcon(){return <ChevronDown size={14} style={{transform:'rotate(180deg)'}}/>;}

const attemptDate=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata',timeZoneName:'short'});
function SavedAttempts({message,evidence}:{message:Message;evidence?:ChatRecord['attemptEvidence']}){
 const ids=chatAttemptEvidenceIds(message);
 if(!ids.length)return null;
 const available=ids.flatMap(id=>{
  const attempt=evidence&&Object.hasOwn(evidence,id)?evidence[id]:null;
  return attempt?[{id,...attempt}]:[];
 });
 const missing=ids.length-available.length;
 return <details className="room-attempt-evidence">
  <summary>Saved attempts ({ids.length})</summary>
  {available.length>0&&<ul>{available.map(({id,title,verdict,timestamp})=>{
   const date=Number.isFinite(Date.parse(timestamp))?attemptDate.format(new Date(timestamp)):'Date unavailable';
   return <li key={id}><a href={'/?view=tracker&kind=attempt-view&record='+encodeURIComponent(id)} target="_blank" rel="noopener noreferrer">
    <strong>{title||'Saved submission'}</strong>
    <span>{verdict.replace(/_/g,' ').replace(/^OK$/i,'Accepted')} · {date}</span>
   </a></li>;
  })}</ul>}
  {missing>0&&<p>{missing===1?'One linked attempt is unavailable.':missing+' linked attempts are unavailable.'}</p>}
 </details>;
}
