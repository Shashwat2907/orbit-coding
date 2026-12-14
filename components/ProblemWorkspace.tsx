'use client';
import {type WorkspaceDraftStore} from '@/lib/client/workspace-drafts';
import {problemTopics} from '@/lib/domain/problem-metadata';
import ProblemTopics from './ProblemTopics';
import ProblemBookmarks from './ProblemBookmarks';
import PracticeReviewControls from './PracticeReviewControls';
import type {PracticeReview} from '@/lib/domain/practice-schedule';
import type {revisionEntryState} from '@/lib/domain/revision-lists';
import ReviewFeedback from './ReviewFeedback';
import OrbitSelect from './OrbitSelect';
import PersonalEditorial from './PersonalEditorial';
import {useEffect,useRef,useState} from 'react';
import SelectionIndicator from './SelectionIndicator';
import {ArrowUpRight,Check,Code2,FileText,History,RefreshCw,Sparkles} from 'lucide-react';
import type {Attempt,Insight,Problem,Workspace,Message,RevisionList} from '@/lib/domain/types';
import type {ProblemFinding} from '@/lib/domain/problem-history';
import {diffLines} from '@/lib/domain/diff';
import Dialog from './Dialog';
import ProblemReplay from './ProblemReplay';
import {personalDifficulty} from '@/lib/domain/personal-difficulty';
import LearningResponse from './LearningResponse';
import PlatformIcon from './PlatformIcon';
type HistoryData={associationConflicts?:number;analysis?:{payload:{attemptId:string};status:string;error?:string}[];problem:Problem;messages:Message[];editingPeriods:number;attempts:Attempt[];total:number;next:number|null;findings:ProblemFinding[];insights:Insight[];coverage:{code:number;accepted:number};periods:{id:string;label:string;basis:string;attempts:string[]}[];comparison:{referenceMissing?:boolean;attempt:Attempt;code:string;codeUnavailable?:boolean;previous:Attempt|null;previousCode:string|null}|null};
type Props={practiceReview?:PracticeReview;calendarRecall?:ReturnType<typeof revisionEntryState>;openRecallTask:(id:string)=>void;startRevision?:(taskId?:string)=>void;revisionDue?:boolean;pickNext?:()=>void;draftStore?:WorkspaceDraftStore;revisionLists?:RevisionList[];manageList?:(id:string)=>void;associationWarning?:string;initialAttemptId?:string;problem:Problem;continueConversation?:(problem:Problem)=>void;busy:boolean;aiConsent?:boolean;configure?:()=>void;close:()=>void;mutate:(path:string,payload:Record<string,unknown>,method?:string)=>Promise<Workspace|null|undefined>};
const observedTime=(seconds:number)=>seconds<60?`${seconds}s`:`${seconds>=3600?Math.floor(seconds/3600)+'h ':''}${Math.floor(seconds/60)%60}m${seconds%60?' '+seconds%60+'s':''}`;
const stamp=(date:string)=>new Date(date).toLocaleString('en-IN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kolkata'});
type ManualResult={problemId:string;afterId:string;beforeId:string}&(
 {status:'loading'}|{status:'error';message:string}|{status:'ready';code:string}
);
function submissionLabel(attempt:Attempt,number?:number){
 return `${number===undefined?'':`#${number} · `}${attempt.verdict} · ${stamp(attempt.timestamp)}`;
}
export default function ProblemWorkspace({practiceReview,calendarRecall,openRecallTask,startRevision,revisionDue,pickNext,draftStore,revisionLists=[],manageList,associationWarning,problem:p,initialAttemptId,busy,aiConsent,configure,close,mutate,continueConversation}:Props){
 const [tab,setTab]=useState('journey'),[data,setData]=useState<HistoryData|null>(null),[historyError,setHistoryError]=useState(''),[earlierError,setEarlierError]=useState(''),[sourceFailure,setSourceFailure]=useState<{id:string;message:string}>(),[selectionBlocked,setSelectionBlocked]=useState(false),[retry,setRetry]=useState(0),[sourceRetry,setSourceRetry]=useState(0),[selected,setSelected]=useState<string|undefined>(initialAttemptId),[loadedComparison,setComparison]=useState<HistoryData['comparison']>(null),[comparing,setComparing]=useState(false),[loadingMore,setLoadingMore]=useState(false),[historyRefreshing,setHistoryRefreshing]=useState(true),[notes,setNotes]=useState(draftStore?.note(p.id)?.text??p.notes),[saved,setSaved]=useState(draftStore?.note(p.id)?.text===p.notes?p.notes:draftStore?.note(p.id)?.saved??p.notes),[diff,setDiff]=useState(true),[confirmClose,setConfirmClose]=useState(false),[saveError,setSaveError]=useState(''),[observedNotes,setObservedNotes]=useState(p.notes),[notesSaving,setNotesSaving]=useState(false);
 const comparison=loadedComparison?.attempt.id===selected?loadedComparison:null;
 const sourceError=sourceFailure?.id===selected?sourceFailure?.message:undefined;
 const [manualOpen,setManualOpen]=useState(false),[beforeId,setBeforeId]=useState(''),[manualResult,setManualResult]=useState<ManualResult>();
 const manualRequest=useRef<AbortController|null>(null),manualToggle=useRef<HTMLButtonElement|null>(null);
 const afterCodeAvailable=Boolean(comparison?.attempt.codeKey&&comparison.code.trim()&&!comparison.codeUnavailable);
 const candidates=comparison&&data?data.attempts.flatMap((attempt,index)=>{
  const after=comparison.attempt;
  const older=after.timestamp.localeCompare(attempt.timestamp)||after.id.localeCompare(attempt.id);
  return older>0&&attempt.codeKey?[{attempt,number:data.total-index}]:[];
 }):[];
 const before=candidates.find(({attempt})=>attempt.id===beforeId);
 const manual=before&&manualResult?.problemId===p.id&&manualResult.afterId===selected&&manualResult.beforeId===beforeId?manualResult:undefined;
 const manualLines=tab==='journey'&&afterCodeAvailable&&manual?.status==='ready'&&comparison?diffLines(manual.code,comparison.code):undefined;
 const manualTruncated=manual?.status==='ready'&&comparison&&(manual.code.split('\n').length>600||comparison.code.split('\n').length>600);
 useEffect(()=>()=>{manualRequest.current?.abort();},[p.id,selected]);
 function clearManualResult(){
  manualRequest.current?.abort();manualRequest.current=null;setManualResult(undefined);
 }
 function closeManual(){
  clearManualResult();setManualOpen(false);setBeforeId('');
 }
 function showFullCode(){
  closeManual();setDiff(false);manualToggle.current?.focus();
 }
 async function compareAttempts(){
  if(!comparison||!before||!afterCodeAvailable||manual?.status==='ready'||manualRequest.current)return;
  const pair={problemId:p.id,afterId:comparison.attempt.id,beforeId:before.attempt.id};
  const controller=new AbortController();manualRequest.current=controller;
  setManualResult({...pair,status:'loading'});
  try{
   const query='id='+encodeURIComponent(pair.problemId)+'&attempt='+encodeURIComponent(pair.beforeId)+'&source=only';
   const response=await fetch('/api/problems?'+query,{signal:controller.signal});
   const value=await response.json() as {attemptId?:string;code?:string;codeUnavailable?:boolean;error?:string};
   if(controller.signal.aborted)return;
   if(!response.ok||value.attemptId!==pair.beforeId||value.codeUnavailable||!value.code?.trim())throw new Error('Could not load saved code for the earlier submission.');
   setManualResult({...pair,status:'ready',code:value.code});
  }catch{
   if(!controller.signal.aborted)setManualResult({...pair,status:'error',message:'Could not load saved code for the earlier submission.'});
  }finally{
   if(manualRequest.current===controller)manualRequest.current=null;
  }
 }
 const noteRequest=useRef(false);
 useEffect(()=>{draftStore?.saveNote(p.id,notes,saved,notesSaving);},[draftStore,p.id,notes,saved,notesSaving]);
 // Keep a dirty draft and its original save baseline while newer notes arrive.
 if(p.notes!==observedNotes){setObservedNotes(p.notes);if(notes===saved||notes===p.notes){setNotes(p.notes);setSaved(p.notes);setSaveError('');}}
 const comparisonRef=useRef<HistoryData['comparison']>(null),historyCountRef=useRef(100),historyPageRequest=useRef<AbortController|null>(null),historyReadRequest=useRef<AbortController|null>(null);
 const [bookmarksDirty,setBookmarksDirty]=useState(false);const [topicsDirty,setTopicsDirty]=useState(false);const [editorialDirty,setEditorialDirty]=useState(false),[insightCategory,setInsightCategory]=useState('All'),[companiesExpanded,setCompaniesExpanded]=useState(false);const [difficulty,setDifficulty]=useState(personalDifficulty(p)),[difficultySaving,setDifficultySaving]=useState(false),[difficultyError,setDifficultyError]=useState('');const [customDifficulty,setCustomDifficulty]=useState<string|null>(null);const labels=[...new Set(['Unrated','Easy','Medium','Hard',difficulty,personalDifficulty(p)])];
 useEffect(()=>{
  const controller=new AbortController();historyReadRequest.current=controller;setHistoryRefreshing(true);
  historyPageRequest.current?.abort();historyPageRequest.current=null;setLoadingMore(false);setHistoryError('');setEarlierError('');
  async function refresh(){
   const wanted=historyCountRef.current,records:Attempt[]=[];let offset=0,page:HistoryData|null=null;
   do{
    const limit=Math.min(500,Math.max(100,wanted-records.length)),r=await fetch('/api/problems?id='+encodeURIComponent(p.id)+'&offset='+offset+'&limit='+limit,{signal:controller.signal}),value=await r.json() as HistoryData&{error?:string};
    if(controller.signal.aborted)return;
    if(!r.ok)throw new Error(value.error||'Your saved attempts could not load.');
    page=value;records.push(...value.attempts);
    if(value.next===null||records.length>=wanted)break;
    if(value.next<=offset)throw new Error('History could not advance. Reopen this journal to refresh.');offset=value.next;
   }while(!controller.signal.aborted);
   if(page&&!controller.signal.aborted){const unique=[...new Map(records.map(a=>[a.id,a])).values()];setData({...page,attempts:unique});setSelected(old=>old||unique[0]?.id);}
  }void refresh().catch(e=>{if(!controller.signal.aborted)setHistoryError(e instanceof Error?e.message:'Saved attempts could not load.');}).finally(()=>{if(historyReadRequest.current===controller){historyReadRequest.current=null;setHistoryRefreshing(false);}});
  return()=>{controller.abort();if(historyReadRequest.current===controller)historyReadRequest.current=null;historyPageRequest.current?.abort();historyPageRequest.current=null;};
 },[p.id,retry]);
 useEffect(()=>{
  if(!selected)return;
  const controller=new AbortController(),current=comparisonRef.current?.attempt.id===selected;
  setSourceFailure(undefined);setComparing(!current||Boolean(comparisonRef.current?.codeUnavailable));if(!current)setComparison(null);
  fetch('/api/problems?id='+encodeURIComponent(p.id)+'&attempt='+encodeURIComponent(selected),{signal:controller.signal}).then(async r=>{
   const value=await r.json() as HistoryData&{error?:string};
   if(controller.signal.aborted)return;
   if(!r.ok)throw new Error(value.error||'Submitted code could not load.');
   if(value.comparison?.attempt.id!==selected)throw new Error('Code for the selected submission could not load. Please retry.');
   comparisonRef.current=value.comparison;setComparison(value.comparison);
  }).catch(e=>{if(!controller.signal.aborted)setSourceFailure({id:selected,message:e instanceof Error?e.message:'Submitted code could not load.'});}).finally(()=>{if(!controller.signal.aborted)setComparing(false);});
  return()=>controller.abort();
 },[p.id,selected,sourceRetry]);
 useEffect(()=>{let last=0;const refresh=()=>{const now=Date.now();if(document.hidden||now-last<1000)return;last=now;setRetry(n=>n+1);setSourceRetry(n=>n+1);};window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);const timer=setInterval(refresh,30000);return()=>{clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);};},[p.id]);
 async function more(){
  if(data?.next==null||historyPageRequest.current||historyReadRequest.current)return;
  const controller=new AbortController();historyPageRequest.current=controller;setLoadingMore(true);setEarlierError('');
  try{
   const r=await fetch('/api/problems?id='+encodeURIComponent(p.id)+'&offset='+data.next,{signal:controller.signal}),value=await r.json() as HistoryData&{error?:string};
   if(controller.signal.aborted)return;
   if(!r.ok)throw new Error(value.error||'Earlier attempts could not load.');
   if(value.next!==null&&value.next<=data.next)throw new Error('Earlier history could not advance. Please retry.');
   const attempts=[...new Map([...data.attempts,...value.attempts].map(a=>[a.id,a])).values()];
   historyCountRef.current=attempts.length;setData({...value,attempts});
  }catch(e){if(!controller.signal.aborted)setEarlierError(e instanceof Error?e.message:'Earlier attempts could not load.');}
  finally{if(historyPageRequest.current===controller){historyPageRequest.current=null;setLoadingMore(false);}}
 }
 async function saveDifficulty(label:string){const previous=personalDifficulty(p);setDifficulty(label);setDifficultySaving(true);setDifficultyError('');const result=await mutate('tracker',{id:p.id,personalDifficulty:label,expectedDifficulty:previous},'PATCH');if(!result){setDifficulty(previous);setDifficultyError('Difficulty could not save. Your previous label is preserved.');}else setCustomDifficulty(null);setDifficultySaving(false);}
 const companies=data?.problem.companies||p.companies||[],activeAttempt=(comparison&&comparison.attempt.id===selected?comparison.attempt:undefined)||data?.attempts.find(a=>a.id===selected),timingLoading=(!data&&historyRefreshing)||comparing;
 const journalDirty=notesSaving||notes!==saved||customDifficulty!==null||editorialDirty||topicsDirty||bookmarksDirty;
 useEffect(()=>{if(!journalDirty)return;const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[journalDirty]);
 const notesConflict=notes!==saved&&p.notes!==saved;
 async function saveNotes(expectedNotes=saved){
  if(noteRequest.current)return;
  const submitted=notes;noteRequest.current=true;setNotesSaving(true);setSaveError('');
  try{const result=await mutate('tracker',{id:p.id,notes:submitted,expectedNotes},'PATCH');if(result){const latest=draftStore?.note(p.id);if(latest)draftStore?.saveNote(p.id,latest.text,submitted);setSaved(submitted);setConfirmClose(false);}else setSaveError('Notes could not save. Your draft is still here. Please retry.');}
  catch{setSaveError('Notes could not save. Your draft is still here. Please retry.');}
  finally{const latest=draftStore?.note(p.id);if(latest?.pending)draftStore?.saveNote(p.id,latest.text,latest.saved);noteRequest.current=false;setNotesSaving(false);}
 }
 function selectAttempt(id:string|undefined){
  if(editorialDirty){setSelectionBlocked(true);return false;}
  setSelectionBlocked(false);if(id!==selected)closeManual();setSelected(id);return true;
 }
 function dismiss(){if(journalDirty){setConfirmClose(true);return false;}return true;}
 return <Dialog title={p.title} onClose={close} beforeClose={dismiss} wide variant="inspector"><div className="problem-workspace">{associationWarning&&<p className="quiet-note" role="status">{associationWarning}</p>}
  {confirmClose&&<div className="unsaved-note-guard" role="alert"><p>{notesSaving?'Notes are saving. Wait for the save to finish before closing.':'You have unsaved notes, topics, a list name, an editorial, or a difficulty label.'}</p><button className="button secondary" onClick={()=>setConfirmClose(false)}>Keep editing</button><button className="button secondary" disabled={notesSaving} onClick={()=>{draftStore?.discardNote(p.id);close();}}>Discard edits & close</button></div>}
  <header className="problem-context"><div><span className="problem-platform"><PlatformIcon provider={p.url.includes('leetcode')?'leetcode':p.url.includes('codeforces')?'codeforces':'manual'}/>{p.url.includes('leetcode')?'LeetCode':p.url.includes('codeforces')?'Codeforces':'Imported problem'}</span><p>{problemTopics(data?.problem||p).join(' · ')||'Topics not fetched yet'}</p></div><a className="button primary" href={p.url} target="_blank" rel="noreferrer">Open problem <ArrowUpRight size={17}/></a></header>
  {revisionDue&&startRevision&&<div className="revision-due-prompt"><span>Ready to revise? Try recalling the approach.</span><button type="button" className="button secondary" disabled={busy} onClick={()=>{if(dismiss())startRevision(calendarRecall?.state==='completed'?undefined:calendarRecall?.taskId);}}>Revise</button></div>}
  <div className="problem-facts" aria-label="Captured history summary"><div><strong>{data?.total??'—'}</strong><span>observed submissions</span></div><div><strong>{data?.coverage.accepted??'—'}</strong><span>accepted verdicts</span></div><div><strong>{data?`${data.coverage.code}/${data.total}`:'—'}</strong><span>code snapshots</span></div><div><strong>{data?.editingPeriods??'—'}</strong><span>captured editor periods</span></div></div>
  <div className="journal-tools"><PracticeReviewControls problemId={p.id} review={practiceReview} calendar={calendarRecall} busy={busy} mutate={mutate} openTask={id=>{if(dismiss())openRecallTask(id);}} startRevision={taskId=>{if(dismiss())startRevision?.(taskId);}} pickNext={pickNext?()=>{if(dismiss())pickNext();}:undefined}/><ProblemBookmarks problem={data?.problem||p} lists={revisionLists} busy={busy} mutate={mutate} onDirty={setBookmarksDirty} manage={manageList}/><details className="journal-context-details"><summary>Problem details & timing</summary><div className="journal-context-content">  <div className="personal-assessment"><label>Your difficulty<OrbitSelect aria-label="Your difficulty" value={difficulty} disabled={busy||difficultySaving} onChange={e=>{if(e.target.value==='__orbit_custom__')setCustomDifficulty(difficulty);else void saveDifficulty(e.target.value);}}>{labels.map(label=><option key={label}>{label}</option>)}<option value="__orbit_custom__">Custom label…</option></OrbitSelect></label>{p.platformDifficulty&&<span>Platform: {p.platformDifficulty}</span>}{p.platformRating!==undefined&&<span>Platform rating: {p.platformRating}</span>}<small role="status">{difficultySaving?'Saving your assessment…':'Your assessment is separate from platform difficulty.'}</small></div>
  {customDifficulty!==null&&<div className="custom-difficulty"><label>Your label<input maxLength={40} value={customDifficulty} onChange={e=>setCustomDifficulty(e.target.value)} placeholder="For example, Needs a trace"/></label><button className="button secondary" onClick={()=>setCustomDifficulty(null)}>Cancel</button><button className="button primary" disabled={busy||difficultySaving||!customDifficulty.trim()} onClick={()=>void saveDifficulty(customDifficulty.trim())}>Save label</button></div>}
  <ProblemTopics problem={data?.problem||p} busy={busy} mutate={mutate} onDirty={setTopicsDirty} onRefresh={()=>setRetry(n=>n+1)}/>
  {difficultyError&&<p className="command-error" role="alert">{difficultyError}</p>}
  <section className="problem-companies" aria-label="Associated companies"><strong>Companies</strong>{companies.length?<div>{(companiesExpanded?companies:companies.slice(0,6)).map(c=><a className="company-tag" key={c.name+c.sourceUrl} href={c.sourceUrl} target="_blank" rel="noreferrer" title={`Source observed ${c.observedAt}${c.window?' · '+c.window:''}`}>{c.name}<ArrowUpRight size={12}/></a>)}{companies.length>6&&<button className="company-tag company-expand" aria-expanded={companiesExpanded} onClick={()=>setCompaniesExpanded(!companiesExpanded)}>{companiesExpanded?'Show fewer':`+${companies.length-6} companies`}</button>}</div>:<span>No matching association in the current community snapshot.</span>}</section><details className="company-source"><summary>Community associations · July 2026</summary><p>Each tag links to its source. These are preparation context, not verified current hiring frequency.</p></details>
  <section className="solve-time-summary" aria-label="Automatically observed solving time"><div className="solve-time-metrics"><div><span>Active editing</span><strong>{timingLoading?'Loading…':activeAttempt?.timing?observedTime(activeAttempt.timing.observedSeconds):'Not captured'}</strong></div><div><span>Estimated problem work</span><strong>{timingLoading?'—':activeAttempt?.timing?.engagedSeconds!==undefined?observedTime(activeAttempt.timing.engagedSeconds):'Not captured'}</strong></div><div><span>Elapsed window</span><strong>{timingLoading?'—':activeAttempt?.timing?observedTime(activeAttempt.timing.elapsedSeconds):'Not captured'}</strong></div></div><p>{timingLoading?'Loading activity for this submission…':historyError&&!data&&!activeAttempt?'Attempt history is unavailable.':activeAttempt?.timing?`Active editing measures foreground editor activity. Problem work also includes captured statement and test interactions. Both allow short thinking pauses with a 60-second idle limit; elapsed time includes breaks. ${activeAttempt.timing.engagedSeconds===undefined?'Reading and testing were not measured by this older capture. ':''}All coverage is partial: silent thinking and work elsewhere cannot be inferred.`:'The paired extension measures new work automatically after you interact with the problem. Opening a tab alone does not start timing. Historical submission timestamps cannot reconstruct your solve time.'}</p></section>
</div></details></div>
  {!!data?.associationConflicts&&<p className="quiet-note" role="status">{data.associationConflicts} manual entry with a conflicting problem link is excluded from this history. The original entry stays saved; open it in Tracker to visit the matching platform submission.</p>}
  <div className="journal-tabs" aria-label="Problem sections"><SelectionIndicator selected={tab} className="journal-tab-marker"/>{[['journey','Attempts',History],['insights','Insights',Sparkles],['editorial','My editorial',FileText],['conversation','With Orby',Sparkles],['notes','My notes',FileText],['replay','Replay',Code2]].map(([id,label,Icon])=><button key={id as string} data-selection-key={id as string} aria-pressed={tab===id} onClick={()=>setTab(id as string)}>{typeof Icon!=='string'&&<Icon size={16}/>}<span>{label as string}</span>{id==='notes'&&notes!==saved&&<i aria-label="Unsaved edits"/>}</button>)}</div>
  {selectionBlocked&&editorialDirty&&<p className="alert" role="alert">Save your editorial before switching submissions.</p>}
  <section className="journal-panel">
  {historyError&&['journey','insights','conversation'].includes(tab)&&<div className="alert journal-read-status">
   <div role="alert"><strong>{data?'Attempt history could not refresh':'Attempt history could not load'}</strong><p>{data?'You can still use the saved records already on screen. ':''}{historyError}</p></div>
   <button type="button" className="text-button" onClick={()=>setRetry(n=>n+1)}><RefreshCw size={15}/>Retry history</button>
  </div>}
  {tab==='journey'&&(!data?(historyRefreshing?<p role="status">Loading your saved attempts…</p>:null):data.total===0?<div className="journal-empty"><History size={30}/><h3>Your next attempt starts the timeline.</h3><p>This problem came from {p.source||'your imported tracker'}. No timestamped submissions have been captured for it yet. Imported completion is preserved; it is not a reconstructed attempt.</p><p className="quiet-note">Automatic submission capture needs the connected extension. Historical editor activity cannot be recovered.</p></div>:<div className="attempt-workbench"><nav className="attempt-rail" aria-label="Submission timeline">{data.attempts.map((a,i)=>{const period=data.periods.find(x=>x.attempts.includes(a.id));return <button key={a.id} className={selected===a.id?'selected':''} aria-pressed={selected===a.id} onClick={()=>selectAttempt(a.id)}><span className="attempt-number">{data.total-i}</span><span><strong>{a.verdict}</strong><small>{stamp(a.timestamp)} · {a.practice?.replaceAll('_',' ')||'Attempt'}</small><small>{period?.label} · {period?.basis}</small></span>{/^(accepted|ok)$/i.test(a.verdict)&&<Check size={15}/>}</button>;})}{earlierError&&<p role="alert" className="quiet-note">Earlier attempts could not load. {earlierError}</p>}{data.next!==null&&<button className="text-button" disabled={loadingMore||historyRefreshing} onClick={more}>{historyRefreshing?'Refreshing…':loadingMore?'Loading…':earlierError?'Retry earlier attempts':'Earlier attempts'}</button>}</nav><div className="attempt-code">{sourceError&&<div className="alert journal-read-status">
   <div role="alert"><strong>Submitted code could not load</strong><p>{sourceError}</p></div>
   <button type="button" className="text-button" onClick={()=>setSourceRetry(n=>n+1)}><RefreshCw size={15}/>Retry submitted code</button>
  </div>}{comparing?<p role="status">Loading submitted code…</p>:comparison?<>{!manualOpen&&comparison.referenceMissing&&<p className="quiet-note" role="status">The source referenced by this review is unavailable. A replacement comparison is not inferred.</p>}<div className="code-toolbar"><span>{comparison.attempt.language||'Language unknown'} · {comparison.attempt.provider}</span>{!manualOpen&&comparison.previous&&comparison.attempt.codeKey&&!comparison.codeUnavailable&&<button className="text-button" aria-pressed={diff} onClick={()=>setDiff(!diff)}>{diff?'Show full code':'Compare previous'}</button>}{afterCodeAvailable&&(manualOpen||candidates.length>0||data.next!==null)&&<button ref={manualToggle} type="button" className="text-button journal-compare-toggle" aria-expanded={manualOpen} onClick={()=>{if(manualOpen)showFullCode();else setManualOpen(true);}}>Compare attempts</button>}</div>
  {manualOpen&&<div className="journal-manual-compare">
   <dl className="journal-compare-pair">
    {before&&<div><dt>Before</dt><dd>{submissionLabel(before.attempt,before.number)}</dd></div>}
    <div><dt>After</dt><dd>{submissionLabel(comparison.attempt)}</dd></div>
   </dl>
   {candidates.length>0?<div className="journal-compare-controls">
    <label>Earlier submission
     <select value={before?beforeId:''} onChange={event=>{clearManualResult();setBeforeId(event.target.value);}}>
      <option value="">Choose an earlier submission</option>
      {candidates.map(({attempt,number})=><option key={attempt.id} value={attempt.id}>{submissionLabel(attempt,number)}</option>)}
     </select>
    </label>
    <button type="button" className="button secondary" disabled={!afterCodeAvailable||!before||manual?.status==='loading'||manual?.status==='ready'} onClick={compareAttempts}>{manual?.status==='error'?'Retry comparison':'Compare'}</button>
   </div>:<p className="quiet-note">{data.next!==null?'Load earlier attempts to find a submission with saved code.':'There are no earlier submissions with saved code.'}</p>}
   {manual?.status==='loading'&&<p role="status">Loading saved source…</p>}
   {manual?.status==='error'&&<p role="alert" className="quiet-note">{manual.message} The selected submission is still visible below.</p>}
   {manualLines&&<>
    <p role="status" className="quiet-note">{manualLines.every(line=>line.type==='same')?'No differences in the displayed lines.':'Line changes between the selected submissions.'}</p>
    <pre className="journal-code" tabIndex={0} aria-label="Selected submission differences"><code>{manualLines.map((line,index)=><span className={'code-line '+line.type} key={index}>{line.type!=='same'&&<span className="journal-diff-marker-label">{line.type==='added'?'Added: ':'Removed: '}</span>}<b aria-hidden="true">{line.type==='added'?'+':line.type==='removed'?'−':' '}</b>{line.text}{'\n'}</span>)}</code></pre>
    {manualTruncated&&<p className="quiet-note">The diff shows the first 600 lines of each submission.</p>}
    <button type="button" className="text-button journal-compare-exit" onClick={showFullCode}>Show full code</button>
   </>}
  </div>}{comparison.attempt.codeKey&&!comparison.codeUnavailable?(manualLines?null:<><p className="quiet-note">{!manualOpen&&diff&&comparison.previous?`Compared with ${stamp(comparison.previous.timestamp)}. ${comparison.attempt.review?comparison.attempt.review.classification+": "+comparison.attempt.review.summary:"Semantic comparison is queued; these are observed edits."}`:'Code captured for this submission.'}</p>{!manualOpen&&comparison.attempt.review&&<div className="attempt-review-brief"><span className="eyebrow">{comparison.attempt.review.classification} · code analysis</span><p>{comparison.attempt.review.changes[0]?.observation||comparison.attempt.review.summary}</p><button className="text-button" onClick={()=>{setInsightCategory('All');setTab('insights');}}>See insights & next steps<ArrowUpRight size={14}/></button><button className="text-button" onClick={()=>setTab('editorial')}>Read my C++ editorial<ArrowUpRight size={14}/></button></div>}<pre className="journal-code" tabIndex={0} aria-label={!manualOpen&&diff&&comparison.previous?'Code difference':'Submitted code'}><code>{!manualOpen&&diff&&comparison.previous?diffLines(comparison.previousCode||'',comparison.code).map((l,i)=><span key={i} className={'code-line '+l.type}><b aria-hidden="true">{l.type==='added'?'+':l.type==='removed'?'−':' '}</b>{l.text}{'\n'}</span>):comparison.code}</code></pre>{!manualOpen&&diff&&comparison.previous&&(comparison.code.split('\n').length>600||(comparison.previousCode||'').split('\n').length>600)&&<p className="quiet-note">Diff limited to the first 600 lines. Use full code to read this submission in full.</p>}</>):<div className="journal-empty"><Code2 size={24}/><h3>Verdict captured. Source unavailable.</h3><p>{comparison.codeUnavailable?'This saved source is currently unavailable. Your submission history, notes and saved editorial remain available. Retry after source recovery.':'This attempt has no code snapshot, so there is no reliable code comparison to show.'}</p>{comparison.codeUnavailable&&!sourceError&&<button type="button" className="button secondary" onClick={()=>setSourceRetry(n=>n+1)}>Retry submitted code</button>}</div>}</>:null}</div></div>)}
  {tab==='insights'&&<div className="problem-findings">{!data?(historyRefreshing?<p role="status">Loading evidence…</p>:null):<><header className="journal-insight-header"><div><span className="eyebrow">From your actual attempts</span><h3>One change. One useful next step.</h3></div><div className="segmented">{[...new Set(['All','Correctness','Complexity','Approach','Implementation','Coverage',...data.findings.map(f=>f.category)])].map(c=><button key={c} aria-pressed={insightCategory===c} className={insightCategory===c?'selected':''} onClick={()=>setInsightCategory(c)}>{c}</button>)}</div></header>
  {activeAttempt?.review&&<p className="quiet-note">{activeAttempt.review.referenceSource?'Reviewed reference baseline. Inspect the submitted code and unexecuted traces.':activeAttempt.review.grounding?'Quoted-source checks applied. Interpretations and generated code still need verification.':'Older AI analysis: source quotes were not checked by the current review policy.'} {activeAttempt.review.grounding?.withheldChanges?activeAttempt.review.grounding.withheldChanges+' unsupported change claims withheld.':''}</p>}
  {activeAttempt?.review?.changes.filter(c=>insightCategory==='All'||c.category===insightCategory).map((change,i)=><article className="specific-insight" key={'change-'+i}><span className="eyebrow">{change.category} · {activeAttempt?.review?.classification}</span><h3>{change.observation}</h3><blockquote>{change.evidence}</blockquote><div className="next-step"><ArrowUpRight size={17}/><p>{change.nextStep}</p></div><div className="insight-actions"><button className="button secondary" onClick={()=>{closeManual();setDiff(true);setTab('journey');}}><Code2 size={15}/>Inspect the change</button><button className="button secondary" onClick={()=>{setNotes(n=>n+(n?'\n\n':'')+change.category+': '+change.observation+'\nNext practice: '+change.nextStep);setTab('notes');}}><FileText size={15}/>Keep in my notes</button></div><details><summary>Evidence & limits</summary><p>{activeAttempt?.review?.uncertainty}</p></details></article>)}
  {activeAttempt&&data.insights.find(i=>i.id==='analysis-'+activeAttempt.id)&&<ReviewFeedback finding={data.insights.find(i=>i.id==='analysis-'+activeAttempt.id)!} busy={busy} mutate={mutate} saved={fresh=>setData(old=>old?{...old,insights:old.insights.map(i=>i.id===fresh.id?fresh:i)}:old)}/>}
  {data.findings.filter(f=>insightCategory==='All'||f.category===insightCategory).map(f=><article key={f.id}><span className="eyebrow">{f.category}</span><h3>{f.title}</h3><p>{f.observation}</p><div className="next-step"><ArrowUpRight size={17}/><p>{f.nextStep}</p></div><div className="insight-actions">{f.category==='Coverage'?<button className="button secondary" onClick={()=>setTab('replay')}>Check captured activity</button>:<button className="button secondary" onClick={()=>{if(selectAttempt(f.evidenceIds.at(-1))){closeManual();setTab('journey');}}}>Inspect relevant attempt</button>}<button className="button secondary" onClick={()=>{setNotes(n=>n+(n?'\n\n':'')+f.title+'\n'+f.nextStep);setTab('notes');}}>Keep next step</button></div><details><summary>Evidence & limits · {f.evidenceIds.length} attempts</summary><p>{f.uncertainty}</p></details></article>)}
  {insightCategory==='All'&&<section className="recall-action"><div><h3>Turn the insight into recall.</h3><p>{activeAttempt?.review?.recallPrompt||'Reconstruct your invariant and a boundary case from a blank editor.'}</p><small>Adds this problem to your revision filter. Dates stay fixed until you approve a schedule change.</small></div><button className="button secondary" disabled={busy||(data.problem.revision==='Yes'||p.revision==='Yes')} onClick={async()=>{if(await mutate('tracker',{id:p.id,revisionNeeded:'Yes'},'PATCH'))setData(old=>old?{...old,problem:{...old.problem,revision:'Yes'}}:old);}}>{data.problem.revision==='Yes'||p.revision==='Yes'?'In revision queue':'Add to revision queue'}</button></section>}
  {!data.findings.length&&!data.attempts.some(a=>a.review?.changes.length)&&<div className="journal-empty"><Sparkles size={28}/><h3>Evidence before advice.</h3><p>{data.analysis?.find(j=>j.status!=='done')?.error||'Captured code is being reviewed. Specific changes appear here once analysis completes.'}</p></div>}</>}</div>}
  <div hidden={tab!=='editorial'}><PersonalEditorial attempt={activeAttempt} problem={p} analysis={data?.analysis} busy={busy} aiConsent={aiConsent} configure={configure} onDirty={setEditorialDirty} onRefresh={()=>{setRetry(n=>n+1);setSourceRetry(n=>n+1);}} mutate={mutate}/></div>
  {tab==='conversation'&&<div className="problem-conversation">
   {continueConversation&&<button className="button secondary" onClick={()=>{if(dismiss())continueConversation(p);}}>{data?.messages?.length?'Continue in Chats':'Ask Orby about this problem'}<ArrowUpRight size={16}/></button>}
   {!data?(historyRefreshing?<p role="status">Loading conversation…</p>:null):data.messages?.length?data.messages.map(m=><article key={m.id} className={'command-message '+m.role}><strong>{m.role==='user'?'You':'Orby'} · {stamp(m.timestamp)}</strong><LearningResponse text={m.text}/>{m.pending&&<small>Response pending · your question is saved</small>}</article>):<p className="quiet-note">Questions about this problem are saved in its chat.</p>}
  </div>}
  {tab==='notes'&&<div className="problem-notes">{saveError&&<p className="alert" role="alert">{saveError}</p>}{notesConflict&&<div className="note-conflict" role="status"><p>A newer note was saved elsewhere. Your draft below is unchanged.</p><details><summary>Review latest saved note</summary><div className="note-conflict-saved" role="region" tabIndex={0} aria-label="Latest saved note">{p.notes||'This note is empty.'}</div><p>Combine anything you want to keep into your draft before replacing the saved note.</p><div className="dialog-actions"><button className="button secondary" disabled={busy||notesSaving} onClick={()=>{setNotes(p.notes);setSaved(p.notes);setSaveError('');}}>Use saved note</button><button className="button secondary" disabled={busy||notesSaving||notes.length>10000} onClick={()=>void saveNotes(p.notes)}>Replace saved note with my draft</button></div></details></div>}{p.pattern&&<p className="note-context"><strong>Your recorded approach</strong>{p.pattern}</p>}<label htmlFor="problem-notes">What you want to remember</label><textarea id="problem-notes" value={notes} onChange={e=>setNotes(e.target.value)} placeholder="The invariant that clicked. A boundary case worth keeping. What you would try differently." rows={10} maxLength={10000}/>{notes.length>10000&&<p className="alert" role="alert">Notes can contain up to 10,000 characters. Shorten your draft to save.</p>}<div className="note-footer"><span role="status">{notesSaving?'Saving notes…':notes===saved?'All note edits saved':'Unsaved note edits'}</span><button className="button primary" disabled={busy||notesSaving||notes===saved||notesConflict||notes.length>10000} onClick={()=>void saveNotes()}>Save notes</button></div><p className="quiet-note">Imported source: {p.source||'unknown'}. Reported independence: {p.assistance||'unknown'}. An accepted verdict is separate from demonstrated recall.</p></div>}
  {tab==='replay'&&<ProblemReplay key={activeAttempt?.id+':'+activeAttempt?.editorEpisodeId} url={p.url} initialEpisodeId={activeAttempt?.editorEpisodeId} through={activeAttempt?.timestamp}/>}
  </section>
 </div></Dialog>;
}
