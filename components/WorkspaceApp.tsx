'use client';
import {createWorkspaceDraftStore,hasWorkspaceDrafts} from '@/lib/client/workspace-drafts';
import OrbitSelect from './OrbitSelect';
import {handleProvider,providerProfileUrl} from '@/lib/domain/provider-handle';
import {conversationReset,type ConversationReset} from '@/lib/domain/conversation-context';
import {threadKey,type CoachContext} from '@/lib/domain/coaching-thread';
import {problemIdentity,taskForSubmission} from '@/lib/domain/problem-history';
import SelectionIndicator from './SelectionIndicator';
import {coalescedRefresh} from '@/lib/client/coalesced-refresh';
import {CoachingContextChanged,readCoachingResponse,type CoachingProgress} from '@/lib/client/coaching-stream';
import {workspaceMutation} from '@/lib/client/workspace-mutation';
import {resolveWorkspaceRoute} from '@/lib/client/workspace-route';
import {BACKUP_GZIP_TYPE,compressBackup,readBackupTransfer} from '@/lib/domain/backup-transport';
import {dashboardPlanAction} from '@/lib/domain/dashboard';
import {Profiler,useState,useEffect,useLayoutEffect,useRef,useCallback,type ReactNode} from 'react';
import {MessagesSquare,LayoutDashboard,ChartNoAxesCombined,ListChecks,UserRound,Search,Sun,Moon,ArrowUpRight,ArrowRight,ChevronRight,CalendarDays,ExternalLink,Settings2,Plus,RefreshCw,Download,X,CheckCircle2,AlertCircle,Code2,Link2,ShieldCheck} from 'lucide-react';
import type {Workspace,Task,Check as LearningCheck,Proposal,Message,Attempt,Problem} from '@/lib/domain/types';
import {today,complete,changesArchivedSchedule} from '@/lib/domain/planning';
import TodayWorkspace from './TodayWorkspace';
import WeeklyPlan from './RoadmapWorkspace';
import TrackerBrowser,{defaultTrackerView,type TrackerView} from './TrackerBrowser';
import TrackerAddProblem from './TrackerAddProblem';
import TrackerAddResource from './TrackerAddResource';
import TrackerResources from './TrackerResources';
import DevelopmentWorkspace,{ArchivedCommit,ArchivedTask} from './DevelopmentWorkspace';
import FinishEarlierSession from './FinishEarlierSession';
import GitHubProjects from './GitHubProjects';
import PreferencesDialog from './PreferencesDialog';
import ProposalAdjustment from './ProposalAdjustment';
import RevisionPlanDialog from './RevisionPlanDialog';
import ReviewWorkspace from './ReviewWorkspace';
import PerformanceReview from './PerformanceReview';
import {diffLines} from '@/lib/domain/diff';
import Dialog from './Dialog';
import ProblemWorkspace from './ProblemWorkspace';
import ProfileActivity from './ProfileActivity';
import ContestReviewDialog from './ContestReviewDialog';
import ProfileIdentity from './ProfileIdentity';
import ConnectionDialog from './ConnectionDialog';
import ProcessingStatus from './ProcessingStatus';
import CommandWorkspace,{type ChatHandoff} from './CommandWorkspace';
import ChatsWorkspace from './ChatsWorkspace';
import RevisionLists from './RevisionLists';
import PracticePicker,{type PracticeSession} from './PracticePicker';
import RevisionExerciseDialog from './RevisionExerciseDialog';
import {practiceReview,recallScheduleStates} from '@/lib/domain/practice-schedule';
import {revisionEntryState} from '@/lib/domain/revision-lists';
import ProblemBookmarks from './ProblemBookmarks';
import TaskWorkspace from './TaskWorkspace';
import TaskRow from './TaskRow';
import {OrbyMark} from './Orby';
import LearningResponse from './LearningResponse';
import {formatCalendarDay} from '@/lib/domain/date-format';
import {useStableAction} from '@/lib/client/use-stable-action';
import {motionCheckEnabled,recordRender} from '@/lib/client/motion-check';
import PlatformIcon from './PlatformIcon';
const measured=(id:string,children:ReactNode)=>motionCheckEnabled()?<Profiler id={id} onRender={recordRender}>{children}</Profiler>:children;
const trackerTabs=[
 ['problems','Problems'],['attempts','Attempts'],['lists','Revision lists'],
 ['resources','Resources'],['checks','Learning checks'],
] as const;
const trackerTitles={problems:'Tracker',attempts:'Attempts',lists:'Revision lists',resources:'Resources',checks:'Learning checks'} as const;
type TrackerTab=typeof trackerTabs[number][0];
function trackerTabFrom(value:string|null):TrackerTab{
 return trackerTabs.find(([id])=>id===value)?.[0]||'problems';
}
const views=[['Dashboard',LayoutDashboard],['Review',ChartNoAxesCombined],['Tracker',ListChecks],['Profile',UserRound],['Chats',MessagesSquare]] as const;
const dateLabel=(date:string,format:Intl.DateTimeFormatOptions={weekday:'long',day:'numeric',month:'long'})=>formatCalendarDay(date,format);
const duration=(minutes:number)=>minutes>=60?`${Math.floor(minutes/60)}h${minutes%60?' '+Math.round(minutes%60)+'m':''}`:`${Math.round(minutes)}m`;
const statusLabel=(s:string)=>s.replace(/_/g,' ').replace(/^./,c=>c.toUpperCase());
export default function WorkspaceApp({initial,attachmentOwner}:{initial:Workspace;attachmentOwner?:string}){
 const [draftStore]=useState(createWorkspaceDraftStore);
 const [trackerViews,setTrackerViews]=useState({problems:defaultTrackerView,attempts:defaultTrackerView});

 useEffect(()=>{let listening=false;const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};const update=()=>{const dirty=hasWorkspaceDrafts(draftStore.getSnapshot());if(dirty===listening)return;listening=dirty;if(dirty)window.addEventListener('beforeunload',warn);else window.removeEventListener('beforeunload',warn);};update();const stop=draftStore.subscribe(update);return()=>{stop();window.removeEventListener('beforeunload',warn);};},[draftStore]);
 const [selectedListId,setSelectedListId]=useState(''),[listDirty,setListDirty]=useState(false);
 const [weeklyPlan,setWeeklyPlan]=useState(false),[archivedDevelopment,setArchivedDevelopment]=useState(false);
 const [finishingSessionId,setFinishingSessionId]=useState<string|null>(null);
 const weeklyPlanHeading=useRef<HTMLHeadingElement>(null),weeklyPlanButton=useRef<HTMLButtonElement>(null);
 const wasWeeklyPlan=useRef(false);
 const [adjustingProposal,setAdjustingProposal]=useState<Proposal|null>(null);const [s,setS]=useState(initial),[view,setView]=useState('Dashboard'),[day,setDay]=useState(today()),[detail,setDetail]=useState<{kind:string;id:string;attemptId?:string;associationWarning?:string}|null>(null),[searchOpen,setSearchOpen]=useState(false),[coachOpen,setCoachOpen]=useState(false),[question,setQuestion]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[settingsOpen,setSettingsOpen]=useState(false),[trackerQuery,setTrackerQuery]=useState(''),[trackerTab,setTrackerTab]=useState<TrackerTab>('problems'),[proposal,setProposal]=useState<Proposal|null>(null),[connection,setConnection]=useState<string|null>(null),[attemptCodes,setAttemptCodes]=useState<Record<string,string>>({}),[diffOpen,setDiffOpen]=useState(false);
 const updateTrackerView=useCallback((patch:Partial<TrackerView>)=>{
  if(trackerTab!=='problems'&&trackerTab!=='attempts')return;
  setTrackerViews(current=>({...current,[trackerTab]:{...current[trackerTab],...patch}}));
 },[trackerTab]);
 const [reviewScope,setReviewScope]=useState<'practice'|'contests'>('practice');
 const [practiceOpen,setPracticeOpen]=useState(false),[practiceReturn,setPracticeReturn]=useState<typeof detail>(null);
 const [revisionExercise,setRevisionExercise]=useState<{problemId:string;calendarTaskId?:string;origin:typeof detail}|null>(null);
 const [practiceSession,setPracticeSession]=useState<PracticeSession>(()=>({day:today(),startedAt:new Date().toISOString(),offered:new Map(),dismissed:[],options:{mode:'mixed',platform:'any'}}));
 const recordRequest=useRef(0);const liveDay=useRef(today());const fileRef=useRef<HTMLInputElement>(null),sRef=useRef(s),busyRef=useRef(false);useLayoutEffect(()=>{sRef.current=s;busyRef.current=busy;},[s,busy]);
 const [searchInstant,setSearchInstant]=useState(false);
 const [chatHandoffs,setChatHandoffs]=useState<ReadonlyMap<string,ChatHandoff>>(()=>new Map()),[commandReturn,setCommandReturn]=useState(false),pendingCompanion=useRef(false);
 const [correctionTarget,setCorrectionTarget]=useState<Workspace['insights'][number]|null>(null),[restoreBackup,setRestoreBackup]=useState<Record<string,unknown>|null>(null);

 const active=s.sessions.find(x=>!x.endedAt),activeTask=s.tasks.find(t=>t.id===active?.taskId);
 const hasArchive=s.tasks.some(task=>task.track==='web')||Boolean(s.totals?.development||s.development?.length);
 const earlierSession=activeTask?.track==='web'?active:undefined;
 const finishingSession=finishingSessionId?s.sessions.find(session=>session.id===finishingSessionId):undefined;
 const finishingTask=s.tasks.find(task=>task.id===finishingSession?.taskId&&task.track==='web');
 const selectedTask=detail?.kind==='task'?s.tasks.find(t=>t.id===detail.id):undefined;
 const selectedProblem=detail?.kind==='problem'?s.problems.find(p=>p.id===detail.id):undefined;
 const revisionProblem=revisionExercise?s.problems.find(p=>p.id===revisionExercise.problemId):undefined;
 const recallStates=recallScheduleStates(s);
 const selectedRecall=selectedProblem?recallStates.get(problemIdentity(selectedProblem.url)):undefined;
 const nextRevision=view==='Tracker'&&trackerTab==='problems'?s.problems.reduce<{id:string;title:string;date:string;taskId?:string}|undefined>((earliest,problem)=>{
  const state=recallStates.get(problemIdentity(problem.url));
  if(!state?.date||!['due','learning_check'].includes(state.state))return earliest;
  if(earliest&&(earliest.date<state.date||earliest.date===state.date&&earliest.id<problem.id))return earliest;
  return {id:problem.id,title:problem.title,date:state.date,taskId:state.taskId};
 },undefined):undefined;
 const selectedCheck=detail?.kind==='check'?s.checks.find(c=>c.id===detail.id):undefined;
 const [savedCoach,setSavedCoach]=useState<{conversationId?:string;context?:CoachContext}>(),[coachTaskId,setCoachTaskId]=useState<string>(),[externalCoach,setExternalCoach]=useState(false);const taskForCoach=externalCoach?s.tasks.find(t=>t.id===coachTaskId&&t.track==='dsa'):(selectedTask?.track==='dsa'?selectedTask:undefined)||s.tasks.find(t=>t.id===coachTaskId&&t.track==='dsa')||(activeTask?.track==='dsa'?activeTask:undefined);
 const [commandDrafts,setCommandDrafts]=useState<Record<string,string>>({});const commandDraftKey=savedCoach?.conversationId&&conversationReset(s,savedCoach.conversationId)?savedCoach.conversationId:threadKey({taskId:taskForCoach?.id,context:savedCoach?.context,conversationId:savedCoach?.conversationId});const saveCommandDraft=useCallback((text:string)=>{setCommandDrafts(previous=>(previous[commandDraftKey]||'')===text?previous:{...previous,[commandDraftKey]:text});},[commandDraftKey]);
 const readTag=useRef<{value:string;revision:number}|null>(null);
 const localContextResets=useRef(new Map<string,{reset:ConversationReset;revision:number}>());
 function preserveContextResets(fresh:Workspace){
  for(const [key,{reset,revision}] of localContextResets.current){
   if(fresh.revision>=revision){localContextResets.current.delete(key);continue;}
   fresh.chatContextResets={...fresh.chatContextResets,[key]:reset};
  }
  return fresh;
 }
 const refreshWorkspace=useRef<ReturnType<typeof coalescedRefresh>|null>(null);
 const captureRefreshPending=useRef(false);
 async function reload(force=false){
 if(busyRef.current&&!force)return;
 captureRefreshPending.current=false;
 if(!refreshWorkspace.current)refreshWorkspace.current=coalescedRefresh(async()=>{
  const observed=sRef.current,tag=readTag.current,controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
  try{
   const response=await fetch('/api/workspace',{cache:'no-store',signal:controller.signal,headers:tag?.revision===observed.revision?{'If-None-Match':tag.value}:undefined});
   if(response.status===304||!response.ok)return;
   const fresh:Workspace=await response.json();
   if(sRef.current!==observed&&fresh.revision<=sRef.current.revision)return;
   const value=response.headers.get('ETag');readTag.current=value?{value,revision:fresh.revision}:null;
   sRef.current=preserveContextResets(fresh);setS(sRef.current);
  }catch{/* Existing data and drafts remain available while offline. */}finally{clearTimeout(timeout);}
 });
 await refreshWorkspace.current();
 }
 useEffect(()=>{
  if(!busy&&captureRefreshPending.current&&!document.hidden)void reload();
 },[busy]);
 const applyConversationReset=useStableAction((key:string,reset:ConversationReset,revision?:number)=>{
  const current=sRef.current;
  if(revision!==undefined&&revision<current.revision)return;
  if(revision!==undefined)localContextResets.current.set(key,{reset,revision});
  if(conversationReset(current,key)?.id===reset.id)return;
  const next={...current,chatContextResets:{...current.chatContextResets,[key]:reset}};
  sRef.current=next;setS(next);
 });
 const mutate=useStableAction(async (path:string,payload:Record<string,unknown>,method:string='POST',progress?:CoachingProgress)=>{busyRef.current=true;setBusy(true);setError('');try{const data:any=await workspaceMutation({path,payload,method,current:()=>sRef.current,refresh:()=>reload(true),request:async revision=>{const body=path==='restore'?await compressBackup({...payload,revision}):JSON.stringify({...payload,revision});const r=await fetch('/api/'+path,{method,headers:{'Content-Type':path==='restore'?BACKUP_GZIP_TYPE:'application/json',...(path==='coach'&&progress?{Accept:'application/x-ndjson'}:{})},body});return {ok:r.ok,status:r.status,data:path==='coach'?await readCoachingResponse(r,progress):await r.json()};}});if(data.tasks){sRef.current=preserveContextResets(data);setS(sRef.current);}setNotice('Saved to your workspace');setTimeout(()=>setNotice(''),2500);return data as Workspace;}catch(e){if(e instanceof CoachingContextChanged){if(e.contextReset&&typeof payload.conversationId==='string')applyConversationReset(payload.conversationId,e.contextReset,e.revision);else await reload(true);throw e;}setError(e instanceof Error?e.message:'Unable to save.');if(/changed|refresh/i.test(String(e)))await reload(true);return null;}finally{busyRef.current=false;setBusy(false);}});
 const navigate=useStableAction((name:string,chat?:string,showWeek:boolean=false)=>{
  if(listDirty){setError('Save or discard your unfinished revision-list reminder before leaving.');return false;}
  ++recordRequest.current;
  setView(name);setWeeklyPlan(showWeek);setArchivedDevelopment(false);setFinishingSessionId(null);setDetail(null);setConnection(null);setSettingsOpen(false);setProposal(null);setAdjustingProposal(null);setSearchOpen(false);setCoachOpen(false);
  const url=new URL(location.href);
  url.searchParams.set('view',name.toLowerCase());
  if(showWeek)url.searchParams.set('plan','week');else url.searchParams.delete('plan');
  if(name==='Tracker')url.searchParams.set('tab',trackerTab);else url.searchParams.delete('tab');
  for(const key of ['record','kind','attempt','coach','archive'])url.searchParams.delete(key);
  if(chat)url.searchParams.set('chat',chat);
  history.pushState(null,'',url);
  return true;
 });
 const loadAttempt=useStableAction((id:string,fromHistory:boolean=false)=>{
  const request=++recordRequest.current;
  setDetail({kind:'loading-attempt',id});
  fetch('/api/tracker?attempt='+encodeURIComponent(id)).then(async r=>{
   const result=await r.json() as {attempt:Attempt;problem?:Problem|null;associationWarning?:string;code?:string|null;error?:string};
   if(!r.ok)throw new Error(result.error||'This submission could not load.');
   if(request!==recordRequest.current)return;
   const {attempt,problem,associationWarning}=result,resolvedId=attempt?.id||id;
   if(problem){
    setS(old=>({...old,problems:old.problems.some(p=>p.id===problem.id)?old.problems:[...old.problems,problem]}));
    setDetail({kind:'problem',id:problem.id,attemptId:resolvedId,associationWarning});
    const url=new URL(location.href);
    url.searchParams.set('record',problem.id);url.searchParams.set('kind','problem');url.searchParams.set('attempt',resolvedId);
    if(fromHistory)history.replaceState(null,'',url);else history.pushState(null,'',url);
   }else{
    setAttemptCodes(c=>({...c,[id]:result.code||''}));
    setS(old=>old.attempts.some(a=>a.id===id)?old:{...old,attempts:[...old.attempts,attempt]});
    setDetail({kind:'attempt-view',id});
   }
  }).catch(e=>{if(request===recordRequest.current){setDetail(null);setError(e.message);}});
 });
 const open=useStableAction((kind:string,id:string)=>{
  if(listDirty){setError('Save or discard your unfinished revision-list reminder before opening another record.');return;}
  setSearchOpen(false);setCoachOpen(false);setSettingsOpen(false);setConnection(null);setProposal(null);setAdjustingProposal(null);setDetail(null);
  if(kind==='evidence'){
   const request=++recordRequest.current;
   fetch('/api/search?record='+encodeURIComponent(id)).then(async response=>{
    const record=await response.json() as {kind:string;id:string;error?:string};
    if(!response.ok)throw new Error(record.error||'This evidence is unavailable.');
    if(request===recordRequest.current)open(record.kind,record.id);
   }).catch(error=>{if(request===recordRequest.current)setError(error.message);});
   return;
  }
  if(kind==='attempt-view'){loadAttempt(id);return;}
  ++recordRequest.current;
  if(kind==='revision-list'){
   setView('Tracker');setWeeklyPlan(false);setArchivedDevelopment(false);setTrackerTab('lists');setSelectedListId(id);
   const url=new URL(location.href);
   url.searchParams.set('view','tracker');url.searchParams.set('tab','lists');url.searchParams.set('kind','revision-list');url.searchParams.set('record',id);
   url.searchParams.delete('plan');url.searchParams.delete('attempt');url.searchParams.delete('archive');
   history.pushState(null,'',url);
   return;
  }
  if(kind==='profile'){navigate('Profile');if(id==='github')return;setConnection(id);}
  else if(kind==='review'){navigate('Review');setReviewScope('practice');setDetail({kind:'review',id});}
  else if(kind==='settings'){setSettingsOpen(true);}
  else setDetail({kind,id});
  const url=new URL(location.href);
  if(kind==='development'||kind==='archived-session'||kind==='task'&&s.tasks.some(task=>task.id===id&&task.track==='web')){
   setView('Profile');setWeeklyPlan(false);setArchivedDevelopment(true);
   url.searchParams.set('view','profile');url.searchParams.set('archive','development');url.searchParams.delete('tab');url.searchParams.delete('plan');
  }
  url.searchParams.delete('attempt');url.searchParams.set('record',id);url.searchParams.set('kind',kind);
  history.pushState(null,'',url);
 });
 useEffect(()=>{
  const applyRoute=(initialLoad=false)=>{
   const route=resolveWorkspaceRoute(location.href,id=>sRef.current.tasks.some(task=>task.id===id&&task.track==='web'));
   if(route.replacement)history.replaceState(null,'',route.replacement);
   const destination=views.find(([name])=>name.toLowerCase()===route.view)?.[0]||'Dashboard';
   if(route.detail?.kind==='revision-list'){
    setView('Tracker');setWeeklyPlan(false);setArchivedDevelopment(false);setTrackerTab('lists');setSelectedListId(route.detail.id);setDetail(null);
   }else{
    setView(destination);setWeeklyPlan(route.weeklyPlan);setArchivedDevelopment(route.archivedDevelopment);setTrackerTab(trackerTabFrom(route.tab));
    if(route.detail?.kind==='attempt-view')loadAttempt(route.detail.id,true);
    else setDetail(route.detail);
   }
   if(initialLoad&&route.coach)setCoachOpen(true);
  };
  applyRoute(true);
  const pop=()=>{
   ++recordRequest.current;
   setReviewScope('practice');setFinishingSessionId(null);setPracticeOpen(false);setPracticeReturn(null);setRevisionExercise(null);
   setSearchOpen(false);setCoachOpen(false);setConnection(null);setSettingsOpen(false);setProposal(null);setAdjustingProposal(null);
   applyRoute();
  };
  window.addEventListener('popstate',pop);
  return()=>window.removeEventListener('popstate',pop);
 },[loadAttempt]);
 useEffect(()=>{
  const interval=setInterval(()=>{const current=today(),previous=liveDay.current;if(current!==previous){setDay(selected=>selected===previous?current:selected);liveDay.current=current;}},60000),poll=setInterval(()=>{if(!document.hidden)void reload();},30000);
  const focus=()=>{if(!document.hidden)void reload();};
  window.addEventListener('focus',focus);document.addEventListener('visibilitychange',focus);
  const key=(e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();const command=document.querySelector('dialog[open].dialog-command');if(command){command.dispatchEvent(new Event('orbit-dismiss'));return;}if(document.querySelector('dialog[open]:not(.dialog-command)')){setNotice('Save or close the open record to use search.');setTimeout(()=>setNotice(''),3000);return;}setCoachOpen(false);setSearchInstant(true);setSearchOpen(o=>!o);}};
  window.addEventListener('keydown',key);if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
  return()=>{clearInterval(interval);clearInterval(poll);window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',focus);window.removeEventListener('keydown',key);};
 },[]);
 useEffect(()=>{
  const intervalMs=15*60_000,controller=new AbortController();
  let lastCheck=-Infinity,checking=false;
  const sync=async()=>{
   if(document.hidden||busyRef.current||checking||performance.now()-lastCheck<intervalMs)return;
   checking=true;lastCheck=performance.now();
   try{
    const response=await fetch('/api/sync',{method:'POST',signal:controller.signal});
    if(!response.ok)return;
    const result=await response.json() as {changed?:boolean};
    if(result.changed&&!controller.signal.aborted)await reload();
   }catch{/* Existing records remain available while offline. */}
   finally{checking=false;}
  };
  void sync();
  const interval=setInterval(sync,intervalMs);
  document.addEventListener('visibilitychange',sync);
  return()=>{controller.abort();clearInterval(interval);document.removeEventListener('visibilitychange',sync);};
 },[]);
 const dashboardAdjust=useCallback(()=>setSettingsOpen(true),[]),browseTasks=useCallback(()=>setDetail({kind:'task-browser',id:''}),[]);
 const viewWeeklyPlan=useCallback(()=>navigate('Dashboard',undefined,true),[navigate]);
 const backToDayPlan=useCallback(()=>navigate('Dashboard'),[navigate]);
 const dashboardStartPlan=useStableAction(()=>createPlan(true)),dashboardRecoverPlan=useStableAction(()=>createPlan(false));
 const renderDashboardTask=useCallback((task:Task)=><TaskRow task={task} open={open} key={task.id}/>,[open]);
 const progressSeen=useRef(initial);
 useEffect(()=>{const previous=progressSeen.current;progressSeen.current=s;const newSolve=s.attempts.some(a=>['Accepted','OK'].includes(a.verdict)&&Date.parse(a.timestamp)>Date.now()-10*60000&&Date.parse(a.timestamp)<=Date.now()+60000&&!previous.attempts.some(old=>old.id===a.id&&['Accepted','OK'].includes(old.verdict)));const completed=s.tasks.some(t=>{const old=previous.tasks.find(old=>old.id===t.id);return old&&!complete(old)&&complete(t);});if(newSolve||completed)window.dispatchEvent(new CustomEvent('orbit-progress'));},[s]);
 useEffect(()=>{const media=matchMedia('(prefers-color-scheme: dark)');let override:HTMLStyleElement|undefined,first=0,second=0;const apply=()=>{const theme=s.settings.theme==='dark'||s.settings.theme==='system'&&media.matches?'dark':'light';document.documentElement.dataset.motion=s.settings.robotMotion?'on':'off';if(document.documentElement.dataset.theme===theme)return;cancelAnimationFrame(first);cancelAnimationFrame(second);override?.remove();override=document.createElement('style');override.textContent='*,*::before,*::after{transition:none!important}';document.head.appendChild(override);document.documentElement.dataset.theme=theme;void document.body.offsetHeight;first=requestAnimationFrame(()=>{second=requestAnimationFrame(()=>{override?.remove();override=undefined;});});};apply();media.addEventListener('change',apply);return()=>{media.removeEventListener('change',apply);cancelAnimationFrame(first);cancelAnimationFrame(second);override?.remove();};},[s.settings.theme,s.settings.robotMotion]);
 useEffect(()=>{if(detail?.kind!=='review'||view!=='Review')return;const frame=requestAnimationFrame(()=>{const element=document.getElementById('insight-'+detail.id);element?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});element?.focus({preventScroll:true});});return()=>cancelAnimationFrame(frame);},[detail,view]);
 useEffect(()=>{const handler=async(e:MessageEvent)=>{if(e.source!==window||e.origin!==location.origin||e.data?.channel!=='orbit-extension')return;if(e.data.type==='capture-committed'){captureRefreshPending.current=true;if(!document.hidden)void reload();return;}if(e.data.type==='pair-device'){try{const r=await fetch('/api/extension/pair',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({extensionId:e.data.extensionId,extensionOrigin:e.data.extensionOrigin})}),data:any=await r.json();window.postMessage({channel:'orbit-app',type:'capture-result',requestId:e.data.requestId,...data,ok:r.ok},location.origin);}catch{window.postMessage({channel:'orbit-app',type:'capture-result',requestId:e.data.requestId,ok:false,error:'Device pairing unavailable'},location.origin);}return;}if(e.data.type==='guide-coach'){
 try{const currentResponse=await fetch('/api/workspace'),current:Workspace=await currentResponse.json();if(!currentResponse.ok)throw new Error('Sign in to Orbit to use coaching.');const p=e.data.payload||{},context=p.context||p,problemUrl=String(context.problemUrl||''),task=problemUrl?taskForSubmission(current.tasks,current.sessions,problemUrl,new Date().toISOString()):undefined,question=String(p.question||'').slice(0,2500);
 const r=await fetch('/api/coach',{method:'POST',headers:{'Content-Type':'application/json','X-Orbit-Owner':String(e.data.expectedOwner||'')},body:JSON.stringify({revision:current.revision,requestId:crypto.randomUUID(),text:question,inputSource:p.inputSource,interactionMode:p.interactionMode,context,conversationId:p.conversationId,intent:p.intent||'auto',taskId:task?.id,fullSolution:false})}),result:any=await r.json();if(!r.ok)throw new Error(result.error||'Coaching unavailable.');const latest=result.messages?.find((m:any)=>m.id===result.coachingResult?.replyId),job=result.jobs?.find((j:any)=>j.kind==='coaching'&&j.payload.userMessageId===result.coachingResult?.messageId);window.postMessage({channel:'orbit-app',type:'capture-result',requestId:e.data.requestId,ok:true,text:latest?.role==='assistant'?latest.text:undefined,pendingReason:job?.error},location.origin);void reload();
 }catch(error){window.postMessage({channel:'orbit-app',type:'capture-result',requestId:e.data.requestId,ok:false,error:error instanceof Error?error.message:'Coaching unavailable'},location.origin);}return;
 }if(e.data.type==='profile-capture'){try{const r=await fetch('/api/capture/profile',{method:'POST',headers:{'Content-Type':'application/json','X-Orbit-Owner':String(e.data.expectedOwner||'')},body:JSON.stringify(e.data.payload)}),result:any=await r.json();window.postMessage({channel:'orbit-app',type:'capture-result',requestId:e.data.requestId,ok:r.ok,error:result.error},location.origin);if(r.ok)void reload();}catch{window.postMessage({channel:'orbit-app',type:'capture-result',requestId:e.data.requestId,ok:false,error:'Profile import unavailable'},location.origin);}return;}if(e.data.type==='capture-context'){try{const r=await fetch('/api/capture/context');const result:any=await r.json();window.postMessage({channel:'orbit-app',type:'capture-result',requestId:e.data.requestId,ok:r.ok,ownerId:result.ownerId,leetcodeHandle:result.leetcodeHandle,error:result.error},location.origin);}catch{window.postMessage({channel:'orbit-app',type:'capture-result',requestId:e.data.requestId,ok:false,error:'Workspace unavailable'},location.origin);}return;}if(e.data.type==='editor-events'){try{const r=await fetch('/api/editor',{method:'POST',headers:{'Content-Type':'application/json','X-Orbit-Owner':String(e.data.expectedOwner||'')},body:JSON.stringify(e.data.payload)});const result:any=await r.json();window.postMessage({channel:'orbit-app',type:'capture-result',requestId:e.data.requestId,ok:r.ok,acknowledged:result.acknowledged,error:result.error},location.origin);}catch{window.postMessage({channel:'orbit-app',type:'capture-result',requestId:e.data.requestId,ok:false,error:'Workspace unavailable'},location.origin);}return;}if(e.data.type==='capture'&&e.data.payload){try{const r=await fetch('/api/capture',{method:'POST',headers:{'Content-Type':'application/json','X-Orbit-Owner':String(e.data.expectedOwner||'')},body:JSON.stringify(e.data.payload)});const result:any=await r.json();window.postMessage({channel:'orbit-app',type:'capture-result',requestId:e.data.requestId,ok:r.ok,error:result.error},location.origin);if(r.ok)reload();}catch{window.postMessage({channel:'orbit-app',type:'capture-result',requestId:e.data.requestId,ok:false,error:'Workspace unavailable'},location.origin);}}if(e.data.type==='coach-context'){setExternalCoach(true);const problemUrl=String(e.data.payload?.problemUrl||''),task=problemUrl?taskForSubmission(sRef.current.tasks,sRef.current.sessions,problemUrl,new Date().toISOString()):undefined;setCoachTaskId(task?.id);const q=String(e.data.payload?.question||'').slice(0,4000);setSavedCoach({context:e.data.payload});if(document.querySelector('dialog[open]:not(.dialog-command)')){pendingCompanion.current=true;setNotice('Your extension question is ready. Close this view to open Orby.');}else setCoachOpen(true);setQuestion(q);}};window.addEventListener('message',handler);return()=>window.removeEventListener('message',handler);},[]);
 async function createPlan(initial=false,reason?:string){const data=await mutate('plans',{action:dashboardPlanAction(sRef.current,initial),reason:reason||'Find a suitable reserved buffer for unfinished work',from:day});if(data)setProposal(data.proposals.at(-1)||null);}
 async function notifications(){try{if(!('Notification'in window)||!('serviceWorker'in navigator))throw new Error('This browser does not support web notifications. On iPhone/iPad, add Orbit to your Home Screen first.');const permission=await Notification.requestPermission();if(permission!=='granted')throw new Error('Notification permission was not granted. You can enable it in your device settings.');const keyResponse=await fetch('/api/notifications'),data:any=await keyResponse.json();if(!keyResponse.ok)throw new Error(data.error);const registration=await navigator.serviceWorker.ready;const key=Uint8Array.from(atob(data.publicKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));const sub=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});await mutate('notifications',{subscription:sub.toJSON()});}catch(e){setError(String(e));}}
 async function exportData(){try{
  const r=await fetch('/api/export',{headers:{Accept:BACKUP_GZIP_TYPE}}),data=await readBackupTransfer(r) as {error?:string;sourceFiles?:{missing?:unknown[]}};
  if(!r.ok)throw new Error(data.error||'Export failed.');
  const blob=new Blob([JSON.stringify(data)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='orbit-backup-'+today()+'.json';a.click();URL.revokeObjectURL(url);
  const missing=Array.isArray(data.sourceFiles?.missing)?data.sourceFiles.missing.length:0;
  setNotice(missing?`Backup downloaded. ${missing} source files were unavailable and are listed in the archive. Full editor replay is not included.`:'Backup downloaded with available source files. Full editor replay is not included.');
 }catch(e){setError(String(e));throw e;}}
 async function restore(file:File){try{const backup=JSON.parse(await file.text());setSettingsOpen(false);setRestoreBackup(backup);}catch(e){setError('Unable to read this backup: '+String(e));}}
 useEffect(()=>{window.scrollTo({top:0,behavior:'instant'});},[view]);
 useLayoutEffect(()=>{
  const showingWeek=view==='Dashboard'&&weeklyPlan;
  const returningToDay=wasWeeklyPlan.current&&!showingWeek&&view==='Dashboard';
  wasWeeklyPlan.current=showingWeek;
  if(showingWeek){
   window.scrollTo({top:0,behavior:'instant'});
   weeklyPlanHeading.current?.focus({preventScroll:true});
  }else if(returningToDay){
   const frame=requestAnimationFrame(()=>weeklyPlanButton.current?.focus());
   return()=>cancelAnimationFrame(frame);
  }
 },[view,weeklyPlan]);
 function closeConnection(){setConnection(null);if(commandReturn){setCommandReturn(false);setCoachOpen(true);}}
 useEffect(()=>{if(!pendingCompanion.current)return;const frame=requestAnimationFrame(()=>{if(document.querySelector('dialog[open].dialog-command')){pendingCompanion.current=false;setNotice('');return;}if(!document.querySelector('dialog[open]')){pendingCompanion.current=false;setNotice('');setCoachOpen(true);}});return()=>cancelAnimationFrame(frame);},[detail,connection,settingsOpen,proposal,adjustingProposal,notice,coachOpen]);
 function selectTrackerTab(tab:TrackerTab){
  if(listDirty){setError('Save or discard your unfinished reminder before changing tabs.');return false;}
  setTrackerTab(tab);
  const url=new URL(location.href);
  url.searchParams.set('tab',tab);
  for(const key of ['record','kind','attempt'])url.searchParams.delete(key);
  history.replaceState(null,'',url);
  return true;
 }
 function openPractice(fromJournal=false){
  if(listDirty){setError('Save or discard your reminder before choosing a problem.');return;}
  const currentDay=today();
  if(practiceSession.day!==currentDay)setPracticeSession({day:currentDay,startedAt:new Date().toISOString(),offered:new Map(),dismissed:[],options:practiceSession.options});
  setPracticeReturn(fromJournal?detail:null);
  if(fromJournal)setDetail(null);
  setPracticeOpen(true);
 }
 function closePractice(restore:boolean){
  if(restore&&practiceReturn)setDetail(practiceReturn);
  setPracticeReturn(null);setPracticeOpen(false);
 }
 function startRevision(problemId:string,calendarTaskId?:string,origin=detail){
  if(listDirty){setError('Save or discard your reminder before starting a revision.');return;}
  ++recordRequest.current;
  setDetail(null);
  setRevisionExercise({problemId,calendarTaskId,origin});
 }
 function closeRevision(){
  if(revisionExercise?.origin)setDetail(revisionExercise.origin);
  setRevisionExercise(null);
 }
 function openArchive(){
  ++recordRequest.current;
  const url=new URL(location.href);
  url.searchParams.set('view','profile');url.searchParams.set('archive','development');
  for(const param of ['tab','plan','record','kind','attempt'])url.searchParams.delete(param);
  setDetail(null);setArchivedDevelopment(true);
  history.pushState(null,'',url);
 }
 const archivedSessionRoute=useStableAction((id:string)=>{
  const current=new URL(location.href);
  if(current.searchParams.get('record')!==id)return;
  current.searchParams.set('kind','archived-session');
  const {replacement}=resolveWorkspaceRoute(current.href);
  history.replaceState(null,'',replacement||current);
  setView('Profile');setWeeklyPlan(false);setArchivedDevelopment(true);
 });
 function closeDetail(){++recordRequest.current;setDetail(null);const url=new URL(location.href);url.searchParams.delete('record');url.searchParams.delete('kind');url.searchParams.delete('attempt');history.replaceState(null,'',url);}
 const content=<div className="app-shell" data-view={view.toLowerCase()}>
 <a className="skip-link" href="#main-workspace">Skip to workspace</a><aside className="sidebar"><a className="brand" href="/" aria-label="Orbit home"><span className="brand-symbol"><span/></span><strong>orbit</strong><span className="brand-tag">Personal</span></a><div className="workspace-identity"><Code2 size={18}/><div><strong>Personal workspace</strong><small>DSA practice</small></div></div><nav aria-label="Main navigation"><SelectionIndicator selected={view} className="nav-selection"/>{views.map(([name,Icon])=><button key={name} data-selection-key={name} aria-current={view===name?'page':undefined} className={'nav-item '+(view===name?'active':'')+(name==='Profile'?' mobile-profile-nav':'')} onClick={()=>navigate(name)}><Icon size={18}/><span>{name}</span>{name==='Dashboard'&&activeTask?.track==='dsa'&&<span className="live-dot"/>}</button>)}</nav><div className="sidebar-bottom"><button aria-label={(s.identity?.name||'Your workspace')+' · My coding profile'} className={"nav-item sidebar-profile "+(view==='Profile'?'active':'')} aria-current={view==='Profile'?'page':undefined} onClick={()=>navigate('Profile')}><span className="avatar">{(s.identity?.name||'Your workspace').slice(0,1)}</span><span><strong>{s.identity?.name||'Your workspace'}</strong><small>My coding profile</small></span><ChevronRight size={15}/></button><a className="nav-item" href="/start"><CheckCircle2 size={18}/>Setup guide</a><button className="nav-item" onClick={()=>setSettingsOpen(true)}><Settings2 size={18}/>Preferences</button><button className="nav-item" onClick={exportData}><Download size={18}/>Export workspace</button><a className="nav-item" href="/signin?return_to=/" target="_top"><ShieldCheck size={18}/>Private workspace</a></div></aside>
 <div className="main-column"><header className="topbar"><span className="breadcrumb">Workspace <ChevronRight size={14}/><strong>{view}</strong></span><button className="search-trigger" aria-label="Search or ask Orby" onClick={()=>{setSearchInstant(false);setSearchOpen(true);}}><Search size={17}/><span>Search or ask Orby</span><kbd>⌘ K</kbd><span className="command-trigger-orby"><OrbyMark/></span></button><button className="icon-button" aria-label="Toggle color theme" onClick={()=>mutate('workspace',{settings:{theme:document.documentElement.dataset.theme==='dark'?'light':'dark'}},'PATCH')}>{s.settings.theme==='dark'?<Sun size={19}/>:<Moon size={19}/>}</button><button className="icon-button" aria-label="Workspace preferences" onClick={()=>setSettingsOpen(true)}><Settings2 size={18}/></button></header>
 <main id="main-workspace" tabIndex={-1}>
 {error&&<div className="alert error" role="alert"><AlertCircle size={18}/><span>{error}</span><button aria-label="Dismiss error" onClick={()=>setError('')}><X size={16}/></button></div>}
 {notice&&<div className="save-toast" role="status"><CheckCircle2 size={16}/>{notice}</div>}
 {view==='Chats'&&<ChatsWorkspace onContextReset={applyConversationReset} attachmentOwner={attachmentOwner} handoffs={chatHandoffs} resolveDraft={(handoff,keepChat)=>{
   setChatHandoffs(previous=>{
    if(previous.get(handoff.key)!==handoff)return previous;
    const next=new Map(previous);
    next.set(handoff.key,keepChat?{key:handoff.key,draft:'',source:'typed',includeContext:true}:{...handoff,draft:''});
    return next;
   });
  }} draftStore={draftStore} s={s} mutate={mutate} configure={()=>setConnection('gemini')}/>}
 {view==='Dashboard'&&(weeklyPlan?
  <WeeklyPlan s={s} day={day} setDay={setDay} busy={busy} open={open} recover={dashboardRecoverPlan} reviewProposal={setProposal} mutate={mutate}
   headingRef={weeklyPlanHeading} backToDay={backToDayPlan} taskUnavailable={detail?.kind==='task'&&!selectedTask}/>:
  measured('dashboard',<TodayWorkspace s={s} day={day} setDay={setDay} browseTasks={browseTasks} finishEarlier={earlierSession?()=>setFinishingSessionId(earlierSession.id):undefined} busy={busy} adjust={dashboardAdjust} navigate={navigate}
   open={open} createPlan={dashboardStartPlan} recoverPlan={dashboardRecoverPlan} mutate={mutate} renderTask={renderDashboardTask} reviewProposal={setProposal}
   viewWeeklyPlan={viewWeeklyPlan} weeklyPlanButton={weeklyPlanButton}/>))}
 {view==='Tracker'&&<>
  <div className="page-heading tracker-heading tracker-clean-heading">
   <div><h1>{trackerTitles[trackerTab]}</h1>{trackerTab==='problems'&&<p className="subtitle">{s.problems.length} saved {s.problems.length===1?'problem':'problems'}</p>}</div>
   {trackerTab==='problems'&&<div className="tracker-page-actions">
    <button className="button primary" onClick={()=>openPractice()}>Pick for me</button>
    <button className="button secondary" onClick={()=>setDetail({kind:'add-problem',id:''})}><Plus size={16}/>Add problem</button>
   </div>}
   {trackerTab==='attempts'&&<button className="button primary" onClick={()=>setDetail({kind:'attempt',id:''})}><Plus size={16}/>Record attempt</button>}
   {trackerTab==='resources'&&<button className="button primary" onClick={()=>setDetail({kind:'add-resource',id:''})}><Plus size={16}/>Add resource</button>}
  </div>
  <div className="tracker-toolbar tracker-clean-navigation">
   <nav className="segmented" aria-label="Tracker sections">{trackerTabs.slice(0,3).map(([id,label])=><button key={id} aria-current={trackerTab===id?'page':undefined} className={trackerTab===id?'selected':''} onClick={()=>selectTrackerTab(id)}>{label}</button>)}</nav>
   <details className="tracker-other-sections">
    <summary>{trackerTabs.slice(3).some(([id])=>id===trackerTab)?trackerTitles[trackerTab]:'More'}</summary>
    <div>{trackerTabs.slice(3).map(([id,label])=><button className="text-button" key={id} aria-current={trackerTab===id?'page':undefined}
     onClick={event=>{if(selectTrackerTab(id))event.currentTarget.closest('details')?.removeAttribute('open');}}>{label}</button>)}</div>
   </details>
  </div>
  {nextRevision&&<div className="revision-due-prompt"><span><strong>Revision due</strong> · {nextRevision.title}</span><button type="button" className="button secondary" disabled={busy} onClick={()=>startRevision(nextRevision.id,nextRevision.taskId)}>Revise</button></div>}
  {(trackerTab==='problems'||trackerTab==='attempts')?<TrackerBrowser kind={trackerTab} view={trackerViews[trackerTab]} updateView={updateTrackerView} revision={s.revision} open={open} mutate={mutate} busy={busy} lists={s.revisionLists||[]} bookmark={id=>setDetail({kind:'bookmark',id})}/>
   :trackerTab==='lists'?<RevisionLists s={s} busy={busy} mutate={mutate} open={open} revise={startRevision} selectedId={selectedListId} select={setSelectedListId} onDirty={setListDirty} reviewPlan={setProposal}/>
   :trackerTab==='resources'?<TrackerResources tasks={s.tasks} open={open}/>
   :<><label className="inline-search tracker-check-search"><Search size={16}/><input value={trackerQuery} onChange={e=>setTrackerQuery(e.target.value)} aria-label="Find a learning check" placeholder="Find a learning check…"/></label>
    <div className="task-list">{s.checks.filter(c=>c.title.toLowerCase().includes(trackerQuery.toLowerCase())).map(c=><button className="task-row" key={c.id} onClick={()=>open('check',c.id)}><span className="task-mark"><ListChecks size={16}/></span><span className="task-copy"><strong>{c.title}</strong><small>{c.id} · {dateLabel(c.date,{day:'numeric',month:'short'})}</small></span><span className="status">{c.grades.every(g=>g===1)&&c.actual!==null&&c.actual<=c.minutes?'Pass':c.grades.some(g=>g!==null)?'Review':'Not graded'}</span><ChevronRight size={15}/></button>)}</div></>}
 </>}
 {view==='Review'&&<><div className="page-heading review-heading"><h1>Review</h1></div>
  <div className="segmented review-scope" role="group" aria-label="Review area">
   <button aria-pressed={reviewScope==='practice'} className={reviewScope==='practice'?'selected':''} onClick={()=>setReviewScope('practice')}>Practice</button>
   <button aria-pressed={reviewScope==='contests'} className={reviewScope==='contests'?'selected':''} onClick={()=>setReviewScope('contests')}>Contests</button>
  </div>
  <PerformanceReview s={s} open={open} busy={busy} scope={reviewScope}/>
  {reviewScope==='practice'&&s.insights.length>0&&<details className="review-findings-disclosure" key={detail?.kind==='review'?detail.id:'findings'} open={detail?.kind==='review'||undefined}>
   <summary>Browse findings</summary>
   <ReviewWorkspace key={detail?.kind==='review'?detail.id:'review'} s={s} busy={busy} mutate={mutate} open={open} bookmark={id=>setDetail({kind:'bookmark',id})} correct={setCorrectionTarget} selected={detail?.kind==='review'?detail.id:undefined}/>
  </details>}
 </>}
 {view==='Profile'&&archivedDevelopment&&<DevelopmentWorkspace s={s} open={open} back={()=>{navigate('Profile');requestAnimationFrame(()=>document.querySelector<HTMLAnchorElement>('.profile-archive-link')?.focus());}}/>}
 {view==='Profile'&&!archivedDevelopment&&<><div className="profile-toolbar"><span>Your coding profile</span><button className="button secondary" onClick={()=>setDetail({kind:'extension',id:''})}><Link2 size={16}/>Set up extension</button></div><ProfileIdentity s={s}/><GitHubProjects projects={s.githubProjects||[]} busy={busy} mutate={mutate}/>{hasArchive&&<a className="text-button profile-archive-link" href="/?view=profile&archive=development" onClick={event=>{
  if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();openArchive();
 }}>Archived development<ChevronRight size={15}/></a>}<ProfileActivity s={s} open={open}/><div className="section-header"><h2>Sources & connection health</h2></div><div className="connection-list">{s.connections.filter(c=>c.id!=='github').map(c=><section className="connection-card" key={c.id}><div className="connection-icon">{['leetcode','codeforces'].includes(c.id)?<PlatformIcon provider={c.id} size={25}/>:c.id==='icloud'?<CalendarDays size={25}/>:c.id==='gemini'?<OrbyMark/>:<Code2 size={25}/>}</div><div className="connection-copy"><div className="connection-title"><h2>{c.id==='gemini'?'Orby intelligence':c.label}</h2><span className={'connection-status '+c.status}><i/>{c.status==='partial'?'Partial coverage':statusLabel(c.status)}</span></div><p>{c.message}</p>{c.stats&&<div className="provider-stats">{Object.entries(c.stats).map(([label,value])=><span key={label}><strong>{String(value)}</strong>{label==='contests'&&c.id==='leetcode'?'reported entries':label}</span>)}</div>}{c.lastSync&&<small>Last successful refresh: {new Date(c.lastSync).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})}</small>}</div><div className="connection-actions"><button className="icon-button" aria-label={'Configure '+(c.id==='gemini'?'Orby intelligence':c.label)} onClick={()=>{setConnection(c.id);}}><Settings2 size={18}/></button><button className="button secondary" disabled={busy} onClick={()=>mutate('integrations',{provider:c.id,action:'refresh'})}><RefreshCw size={15}/>Refresh</button>{handleProvider(c.id)&&providerProfileUrl(c.id,s.identity?.handles[c.id])&&<a className="icon-button" aria-label={'Open '+c.label+' profile'} target="_blank" rel="noreferrer" href={providerProfileUrl(c.id,s.identity?.handles[c.id])}><ArrowUpRight size={17}/></a>}</div></section>)}</div><ProcessingStatus/><details className="sync-health processing-saved-details"><summary>Saved update details</summary><p>Progress saves first. External updates retry without discarding your work.</p>{s.jobs.filter(j=>j.status!=='done').slice(-10).map(j=><div className="job-row" key={j.id}><span>{j.kind} · {String(j.payload.taskId||j.payload.problemId||j.payload.checkId||'Update')}</span><span>{statusLabel(j.status)}</span>{j.error&&<small>{j.error}</small>}</div>)}{!s.jobs.some(j=>j.status!=='done')&&<p className="quiet-note">No pending updates.</p>}</details></>}
 </main><footer className="app-footer"><span><ShieldCheck size={13}/>Private to you</span><span>{s.tasks.filter(t=>t.track==='dsa'&&!t.savedResource).length} tasks · {s.problems.length} saved problem records · Shared learning record</span></footer></div>
 {correctionTarget&&<FindingCorrection finding={correctionTarget} latest={s.insights.find(i=>i.id===correctionTarget.id)} busy={busy} close={()=>setCorrectionTarget(null)} save={async (correction,baseline)=>{const result=await mutate('reviews',{id:baseline.id,correction,sourceVersion:baseline.sourceVersion,expectedFeedbackVersion:baseline.feedback?.version||0},'PATCH');if(result)setCorrectionTarget(null);return Boolean(result);}}/>}
 {restoreBackup&&<Dialog title="Restore this workspace backup?" onClose={()=>setRestoreBackup(null)}><p>Your current records will be exported before restoring. Restoring replaces this workspace with the backup’s records. Login and connected devices stay unchanged.</p><p className="quiet-note">Missing source files can keep an identical reference already in your workspace. If a required reference is absent or has changed, the restore stops. This export does not include full editor replay.</p><div className="dialog-actions"><button className="button secondary" onClick={()=>setRestoreBackup(null)}>Keep current workspace</button><button className="button primary" disabled={busy} onClick={async()=>{try{await exportData();if(await mutate('restore',{backup:restoreBackup}))setRestoreBackup(null);}catch{/* Export errors remain visible; restoration does not proceed. */}}}>Export & restore</button></div></Dialog>}
 {(searchOpen||coachOpen)&&<CommandWorkspace draftStore={draftStore} instant={searchOpen&&searchInstant} s={s} context={taskForCoach} problemContext={savedCoach?.context} savedConversationId={savedCoach?.conversationId} initialMode={coachOpen?'ask':'find'} initialText={(coachOpen?question:'')||commandDrafts[commandDraftKey]||''} onDraftChange={saveCommandDraft} close={()=>{setSearchOpen(false);setCoachOpen(false);setQuestion('');setExternalCoach(false);setSavedCoach(undefined);}} open={open} chats={handoff=>{
    if(!navigate('Chats',handoff.key))return;
    const existing=draftStore.chat(handoff.key)?.text;
    draftStore.carryChat(handoff.key,handoff.draft,handoff.source);
    setChatHandoffs(previous=>new Map(previous).set(handoff.key,{...handoff,draft:existing&&existing!==handoff.draft?handoff.draft:''}));
    setQuestion('');setExternalCoach(false);setSavedCoach(undefined);
   }} mutate={mutate} configure={draft=>{setQuestion(draft);setCommandReturn(true);setSearchOpen(false);setCoachOpen(false);setConnection('gemini');}} propose={()=>{setSearchOpen(false);setCoachOpen(false);void createPlan();}}/>}
 {detail?.kind==='task-browser'&&<TaskBrowser tasks={s.tasks.filter(t=>t.track==='dsa'&&!t.savedResource)} open={open} close={closeDetail}/>}
 {selectedTask?.track==='web'&&<ArchivedTask key={selectedTask.id} s={s} task={selectedTask} open={open} close={closeDetail}/>}
 {detail?.kind==='task'&&!selectedTask&&!weeklyPlan&&<Dialog title="Task unavailable" onClose={closeDetail}><p role="status">This task is unavailable in your workspace.</p></Dialog>}
 {selectedTask?.track==='dsa'&&<TaskWorkspace key={selectedTask.id} task={selectedTask} workspace={s} busy={busy} mutationError={error} mutate={mutate} close={closeDetail} openProblem={id=>open('problem',id)} finishEarlier={earlierSession?()=>setFinishingSessionId(earlierSession.id):undefined}/>}
 {finishingSession&&finishingTask&&<FinishEarlierSession key={finishingSession.id} session={finishingSession} task={finishingTask} busy={busy} close={()=>setFinishingSessionId(null)} saved={()=>{setFinishingSessionId(null);requestAnimationFrame(()=>(document.querySelector<HTMLButtonElement>('dialog[open] [data-start-focus]')||document.querySelector<HTMLButtonElement>('[data-start-focus]'))?.focus());}} mutate={mutate}/>}
 {practiceOpen&&<PracticePicker s={s} day={today()} session={practiceSession} updateSession={setPracticeSession} busy={busy} mutate={mutate} open={open} revise={(id,taskId)=>startRevision(id,taskId,practiceReturn)} close={closePractice}/>}
 {selectedProblem&&<ProblemWorkspace practiceReview={practiceReview(s,selectedProblem)} calendarRecall={revisionEntryState(s,problemIdentity(selectedProblem.url))} openRecallTask={id=>open('task',id)} revisionDue={selectedRecall?.state==='due'||selectedRecall?.state==='learning_check'} startRevision={taskId=>startRevision(selectedProblem.id,taskId)} pickNext={()=>openPractice(true)} draftStore={draftStore} revisionLists={s.revisionLists||[]} key={selectedProblem.id+':'+(detail?.attemptId||'latest')} associationWarning={detail?.associationWarning} initialAttemptId={detail?.attemptId} problem={selectedProblem} continueConversation={problem=>{
  const context={problemUrl:problem.url,title:problem.title};
  const key=threadKey({context});
  if(!navigate('Chats',key))return;
  setChatHandoffs(previous=>new Map(previous).set(key,{
   key,draft:previous.get(key)?.draft||'',source:previous.get(key)?.source||'typed',
   includeContext:true,preferSavedContext:true,context:{...context,title:context.title.slice(0,200),statement:problem.statement?.slice(0,6000)},
  }));
 }} busy={busy} mutate={mutate} close={closeDetail}/>}
 {revisionExercise&&revisionProblem&&<RevisionExerciseDialog key={revisionProblem.id} problem={revisionProblem} workspace={s} calendarTaskId={revisionExercise.calendarTaskId} busy={busy} mutate={mutate} onClose={closeRevision}
  openCalendar={id=>{setRevisionExercise(null);open('task',id);}}
  openJournal={()=>{setRevisionExercise(null);open('problem',revisionProblem.id);}}
  pickNext={()=>{setRevisionExercise(null);openPractice();if(revisionExercise.origin)setPracticeReturn(revisionExercise.origin);}}/>}
 {detail?.kind==='contest-review'&&<ContestReviewDialog key={detail.id} id={detail.id} latest={s.contestReviews?.[detail.id]} busy={busy} mutate={mutate} open={open} close={closeDetail}/>}
 {selectedCheck&&<CheckDetail check={selectedCheck} busy={busy} mutate={mutate} close={closeDetail}/>}
 {proposal?.revisionPlan&&<RevisionPlanDialog key={proposal.id} proposal={proposal} s={s} busy={busy} mutate={mutate} close={()=>setProposal(null)} review={setProposal} open={open}/>}
 {proposal&&!proposal.revisionPlan&&changesArchivedSchedule(s,proposal)&&<Dialog title="Schedule preview needs updating" onClose={()=>setProposal(null)}>
  <p>Build a fresh preview before accepting schedule changes.</p>
  <div className="dialog-actions"><button className="button secondary" onClick={()=>setProposal(null)}>Cancel</button>
   <button className="button secondary" disabled={busy} onClick={async()=>{if(await mutate('plans',{action:'reject',proposalId:proposal.id,reason:'Rejected'}))setProposal(null);}}>Reject</button>
   <button className="button primary" disabled={busy} onClick={()=>{setAdjustingProposal(proposal);setProposal(null);}}>Build fresh preview</button></div>
 </Dialog>}
 {proposal&&!proposal.revisionPlan&&!changesArchivedSchedule(s,proposal)&&<Dialog title="Review schedule changes" onClose={()=>setProposal(null)} wide><p>{proposal.reason}</p><div className="proposal-summary"><strong>{proposal.moves.length} affected tasks</strong><p>{proposal.forecast}</p><p className="quiet-note">Completed outcomes are protected. Date updates use Asia/Kolkata and fill derived blank dates. Existing milestone deadlines may change.</p></div><div className="moves">{proposal.moves.map(m=><div key={m.taskId}><strong>{s.tasks.find(t=>t.id===m.taskId)?.title}</strong><span>{dateLabel(m.from,{day:'numeric',month:'short'})}<ArrowRight size={14}/>{dateLabel(m.to,{day:'numeric',month:'short',year:'numeric'})}</span><small>{duration(m.minutes)} remaining · {m.reason}</small></div>)}</div><div className="dialog-actions"><button className="button secondary" disabled={busy} onClick={()=>{setAdjustingProposal(proposal);setProposal(null);}}>Adjust proposal</button><button className="button secondary" disabled={busy} onClick={async()=>{await mutate('plans',{action:'reject',proposalId:proposal.id,reason:'Rejected'});setProposal(null);}}>Reject</button><button className="button primary" disabled={busy||proposal.status!=='pending'} onClick={async()=>{const result=await mutate('plans',{action:'accept',proposalId:proposal.id});if(result){setProposal(null);}}}>Accept changes</button></div></Dialog>}
 {adjustingProposal&&<ProposalAdjustment proposal={adjustingProposal} s={s} day={day} busy={busy} close={()=>{setProposal(adjustingProposal);setAdjustingProposal(null);}} submit={async adjustment=>{const result=await mutate('plans',{action:'adjust',proposalId:adjustingProposal.id,adjustment});if(result){setAdjustingProposal(null);setProposal(result.proposals.at(-1)||null);}}}/>} 
 {settingsOpen&&<><PreferencesDialog s={s} day={day} busy={busy} error={error} mutate={mutate} onClose={()=>setSettingsOpen(false)} preview={()=>{setSettingsOpen(false);createPlan();}} notifications={notifications} exportData={exportData} restore={()=>fileRef.current?.click()}/><input ref={fileRef} type="file" accept="application/json" hidden onChange={e=>{if(e.target.files?.[0])restore(e.target.files[0]);}}/></>}
 {connection&&connection!=='github'&&<ConnectionDialog key={connection} provider={connection} s={s} busy={busy} mutate={mutate} onClose={closeConnection}/> }
 {detail?.kind==='extension'&&<Dialog title="Orbit, alongside your code" onClose={closeDetail}><div className="extension-character"><OrbyMark/></div><p>Choose Local Orbit while developing, or Hosted Orbit in the package downloaded from your deployed workspace.</p><p>The Arc extension captures supported submissions, their source code, and the visible problem statement automatically. Asking Orby also includes the current editor context.</p><ol className="instructions"><li>Download the extension package below and unzip it.</li><li>Open Arc’s extensions manager and enable Developer mode.</li><li>Choose Load unpacked and select the extension folder.</li><li>Open Orbit and choose “Pair with signed-in Orbit” in the extension popup. Active editor time is captured automatically. Enable optional editor replay to retain detailed editing events.</li><li>After pairing, Orbit’s page can be closed. Keep the selected backend available; queued captures retry automatically. A hosted package connects only to its configured Orbit address.</li></ol><a className="button primary" href="/api/extension/download" download><Download size={16}/>Download extension</a><button className="button secondary" onClick={async()=>{const r=await fetch('/api/extension/pair',{method:'DELETE'});if(r.ok)setNotice('Extension devices revoked. Pair again to resume capture.');else setError('Device access could not be revoked.');}}>Revoke paired devices</button><p className="quiet-note">Automatic source capture must be verified on your signed-in platform pages. Missing code is labeled, never reconstructed.</p></Dialog>}
 {detail?.kind==='bookmark'&&s.problems.find(p=>p.id===detail.id)&&<BookmarkDialog problem={s.problems.find(p=>p.id===detail.id)!} lists={s.revisionLists||[]} busy={busy} mutate={mutate} close={closeDetail} open={open}/>}
 {detail?.kind==='add-resource'&&<TrackerAddResource busy={busy} close={closeDetail} open={open} mutate={mutate}/>}
 {detail?.kind==='add-problem'&&<TrackerAddProblem busy={busy} close={closeDetail} open={open} mutate={mutate}/>}
 {detail?.kind==='attempt'&&<AttemptForm mutate={mutate} busy={busy} close={closeDetail}/>}
 {detail?.kind==='conversation'&&<ConversationRecord key={detail.id} id={detail.id} close={closeDetail} continueWith={key=>navigate('Chats',key)}/>}
 {(detail?.kind==='session'||detail?.kind==='archived-session')&&<SessionRecord key={detail.id} id={detail.id} close={closeDetail} onArchived={archivedSessionRoute}/>}
 {detail?.kind==='development'&&<ArchivedCommit key={detail.id} s={s} id={detail.id} close={closeDetail} open={open}/>}
 {detail?.kind==='attempt-view'&&(()=>{const a=s.attempts.find(a=>a.id===detail.id);if(!a)return null;const prev=s.attempts.filter(x=>x.problemUrl===a.problemUrl&&x.timestamp<a.timestamp).sort((a,b)=>b.timestamp.localeCompare(a.timestamp))[0];return <Dialog title={a.title+' · '+a.verdict} onClose={closeDetail} wide variant="inspector"><p>{a.provider} · {a.language} · {a.runtime||'Runtime unavailable'} · {a.memory||'Memory unavailable'}</p><p className="quiet-note">Submission timing is not active solving time. Assistance: {a.assistance}.</p>{prev&&<button className="button secondary" onClick={()=>{setDiffOpen(!diffOpen);fetch('/api/tracker?attempt='+prev.id).then(r=>r.json()).then((d:any)=>setAttemptCodes(c=>({...c,[prev.id]:d.code||''})));}}>Compare previous attempt</button>}{diffOpen&&prev?<div className="diff-view"><p className="quiet-note">{prev.verdict} → {a.verdict}. Line differences do not establish semantic improvement by themselves.</p>{attemptCodes[prev.id]&&attemptCodes[a.id]?<pre>{diffLines(attemptCodes[prev.id],attemptCodes[a.id]).map((line,i)=><span className={'diff-line '+line.type} key={i}>{line.type==='added'?'+':line.type==='removed'?'-':' '} {line.text}{'\n'}</span>)}</pre>:<p>Both captured sources are needed for an accurate comparison.</p>}</div>:<pre className="source-code">{attemptCodes[a.id]||'Source code was not captured. Use the extension for future attempts.'}</pre>}<a className="text-button" href={a.problemUrl} target="_blank" rel="noreferrer">Open problem<ExternalLink size={14}/></a></Dialog>;})()}
 </div>;
 return measured('workspace',content);
}

type EditorProps={busy:boolean;mutate:(path:string,payload:Record<string,unknown>,method?:string)=>Promise<Workspace|null>;close:()=>void};
function CheckDetail({check:c,busy,mutate,close}:EditorProps&{check:LearningCheck}){const [grades,setGrades]=useState(c.grades),[actual,setActual]=useState(c.actual??0);return <Dialog title={c.title} onClose={close}><p className="criteria">{c.instructions}</p><h3>Demonstrate understanding</h3><p>{c.criteria}</p>{['Correctness','Explanation','Complexity','Independent recall'].map((v,i)=><label className="toggle" key={v}><input type="checkbox" checked={grades[i]===1} onChange={e=>setGrades(old=>old.map((g,n)=>n===i?(e.target.checked?1:0):g))}/>{v}</label>)}<label className="credential-field">Actual minutes<input type="number" min="0" max="600" value={actual} onChange={e=>setActual(Number(e.target.value))}/></label><p className="quiet-note">Target: {c.minutes} minutes. {c.repair}</p><div className="dialog-actions"><button className="button primary" disabled={busy} onClick={async()=>{if(await mutate('tracker',{id:c.id,grades,actual},'PATCH'))close();}}>Save check</button></div></Dialog>}
function AttemptForm({busy,mutate,close}:EditorProps){const [title,setTitle]=useState(''),[url,setUrl]=useState(''),[verdict,setVerdict]=useState('Accepted'),[code,setCode]=useState(''),[timestamp,setTimestamp]=useState(new Date().toISOString().slice(0,16));return <Dialog title="Record your attempt" onClose={close}><p className="quiet-note">Use this when a platform capture is unavailable. The source remains labeled manual.</p><label className="credential-field">Problem title<input value={title} onChange={e=>setTitle(e.target.value)}/></label><label className="credential-field">Problem URL<input type="url" value={url} onChange={e=>setUrl(e.target.value)}/></label><label className="credential-field">Submission time (UTC)<input type="datetime-local" value={timestamp} onChange={e=>setTimestamp(e.target.value)}/></label><label className="credential-field">Verdict<OrbitSelect aria-label="Verdict" value={verdict} onChange={e=>setVerdict(e.target.value)}>{['Accepted','Wrong Answer','Time Limit Exceeded','Runtime Error','Compilation Error'].map(v=><option key={v}>{v}</option>)}</OrbitSelect></label><label className="credential-field">Submitted C++<textarea className="code-input" rows={9} value={code} onChange={e=>setCode(e.target.value)}/></label><div className="dialog-actions"><button className="button primary" disabled={busy||!title||!url} onClick={async()=>{if(await mutate('capture',{provider:'manual',providerId:crypto.randomUUID(),problemUrl:url,title,verdict,timestamp:new Date(timestamp+'Z').toISOString(),language:'C++',code}))close();}}>Record attempt</button></div></Dialog>}

function SessionRecord({id,close,onArchived}:{id:string;close:()=>void;onArchived:(id:string)=>void}){const [session,setSession]=useState<any>(null),[error,setError]=useState('');useEffect(()=>{const controller=new AbortController();fetch('/api/sessions?id='+encodeURIComponent(id),{signal:controller.signal}).then(async r=>{const data:any=await r.json();if(!r.ok)throw new Error(data.error);if(controller.signal.aborted)return;setSession(data);if(data.archived)onArchived(id);}).catch(e=>{if(e.name!=='AbortError')setError(e.message);});return()=>controller.abort();},[id,onArchived]);return <Dialog title={session?.title||'Session record'} onClose={close}>{error?<p role="alert">{error}</p>:session?<><p className="detail-meta">{new Date(session.startedAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} · {duration(session.seconds/60)} recorded effort</p><h3>Closing reflection</h3><p className="archived-note">{session.reflection||'No reflection recorded.'}</p><p className="quiet-note">Assistance: {session.assistance||'Unknown'}. Submission timing remains a separate measure.</p></>:<p role="status">Loading session…</p>}</Dialog>;}

type SavedExchange={selected:Message;context:Message[];conversationId:string};
function ConversationRecord({id,close,continueWith}:{id:string;close:()=>void;continueWith:(key:string)=>void}){
 const [record,setRecord]=useState<SavedExchange|null>(null),[error,setError]=useState('');
 useEffect(()=>{
  const controller=new AbortController();
  fetch('/api/coach?snapshot=omit&message='+encodeURIComponent(id),{signal:controller.signal}).then(async response=>{
   if(!response.ok){
    const data=await response.json() as {error?:string};
    throw new Error(data.error||'The saved conversation couldn’t load.');
   }
   setRecord(await response.json() as SavedExchange);
  }).catch(e=>{if(e.name!=='AbortError')setError(e.message);});
  return()=>controller.abort();
 },[id]);
 return <Dialog title="Coaching context" onClose={close}>{error?<p role="alert">{error}</p>:!record?<p role="status">Loading the saved exchange…</p>:<>
  <p className="quiet-note">{new Date(record.selected.timestamp).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} · {record.selected.intent||'Discussion'}</p>
  <div className="recorded-conversation">{record.context.map(message=><div key={message.id} className={'message '+message.role} data-selected={message.id===id}>
   <strong>{message.role==='user'?'You':'Orby'}</strong>{message.role==='assistant'?<LearningResponse text={message.text}/>:<p>{message.text}</p>}
   {message.pending&&<small>Response queued · tracking continues</small>}
  </div>)}</div>
  <div className="dialog-actions"><button className="button primary" onClick={()=>continueWith(record.conversationId)}>Continue this conversation<ArrowUpRight size={16}/></button></div>
 </>}</Dialog>;
}

function TaskBrowser({tasks,open,close}:{tasks:Task[];open:(kind:string,id:string)=>void;close:()=>void}){const [query,setQuery]=useState(''),[limit,setLimit]=useState(40);const found=tasks.filter(t=>t.track==='dsa'&&(t.title+' '+t.topic+' '+t.id).toLowerCase().includes(query.toLowerCase()));return <Dialog title="All tasks" onClose={close} wide><div className="tracker-toolbar"><label className="inline-search"><Search size={16}/><input value={query} onChange={e=>{setQuery(e.target.value);setLimit(40);}} aria-label="Find a task, topic or ID" placeholder="Find a task, topic or ID…"/></label></div><p className="quiet-note">{found.length} matching tasks</p><div className="task-list">{found.slice(0,limit).map(t=><button className="task-row" key={t.id} onClick={()=>open('task',t.id)}><span className="task-copy"><strong>{t.title}</strong><small>{t.topic} · {dateLabel(t.date,{day:'numeric',month:'short'})}</small></span><span className="status">{statusLabel(t.status)}</span><ChevronRight size={16}/></button>)}</div>{found.length>limit&&<button className="button secondary" onClick={()=>setLimit(n=>n+40)}>Show more tasks</button>}</Dialog>;}

function FindingCorrection({finding,latest,busy,close,save}:{finding:Workspace['insights'][number];latest?:Workspace['insights'][number];busy:boolean;close:()=>void;save:(correction:string,baseline:Workspace['insights'][number])=>Promise<boolean>}){
 const [text,setText]=useState(finding.correction||''),[baseline,setBaseline]=useState(finding),[discard,setDiscard]=useState(false),[error,setError]=useState('');
 const changed=latest&&(latest.sourceVersion!==baseline.sourceVersion||(latest.feedback?.version||0)!==(baseline.feedback?.version||0));
 return <Dialog title="Correct this interpretation" onClose={close} beforeClose={()=>{if(text!==(baseline.correction||'')){setDiscard(true);return false;}return true;}}><p className="quiet-note">{baseline.title}</p><label className="credential-field">What context is missing?<textarea rows={5} maxLength={4000} autoFocus value={text} onChange={e=>setText(e.target.value)}/></label>{changed&&<div className="unsaved-note-guard" role="status"><p>The finding or its feedback changed while this draft was open.</p><p>{latest.body}</p><button className="button secondary" onClick={()=>{setBaseline(latest);setError('');}}>Keep my draft and use latest finding</button><button className="button secondary" onClick={()=>{setText(latest.correction||'');setBaseline(latest);setError('');}}>Replace draft with saved correction</button></div>}{discard&&<div className="unsaved-note-guard"><p>Your correction has unsaved edits.</p><button className="button secondary" onClick={()=>setDiscard(false)}>Keep editing</button><button className="button secondary" onClick={close}>Discard & close</button></div>}<div className="dialog-actions"><button className="button primary" disabled={busy||Boolean(changed)} onClick={async()=>{setError('');if(!await save(text,baseline))setError('Correction could not save. Your draft remains here. Compare the latest finding before retrying.');}}>Save correction</button></div>{error&&<p className="command-error" role="alert">{error}</p>}<p className="quiet-note">Your correction is preserved when analysis is regenerated and is supplied as context on its next approved analysis pass. A new source version remains unconfirmed; saving a correction does not verify it.</p></Dialog>;
}

function BookmarkDialog({problem,lists,busy,mutate,close,open}:{problem:Workspace["problems"][number];lists:NonNullable<Workspace["revisionLists"]>;busy:boolean;mutate:(path:string,payload:Record<string,unknown>,method?:string)=>Promise<Workspace|null>;close:()=>void;open:(kind:string,id:string)=>void}){const [dirty,setDirty]=useState(false),[confirm,setConfirm]=useState(false);return <Dialog title={"Save "+problem.title} onClose={close} beforeClose={()=>{if(dirty){setConfirm(true);return false;}return true;}}>{confirm&&<div className="unsaved-note-guard" role="alert"><p>Your new list name has not been saved.</p><button className="button secondary" onClick={()=>setConfirm(false)}>Keep editing</button><button className="button secondary" onClick={close}>Discard draft</button></div>}<ProblemBookmarks problem={problem} lists={lists} busy={busy} mutate={mutate} expanded onDirty={setDirty} manage={id=>{if(dirty){setConfirm(true);return;}close();open("revision-list",id);}}/></Dialog>;}
