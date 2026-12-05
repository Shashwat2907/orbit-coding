'use client';
import {useState} from 'react';
import {addDays,today} from '@/lib/domain/planning';
import {ArrowRight,Shuffle} from 'lucide-react';
import {pickPractice,practiceContests,practiceDifficulty,practicePlatform,type PracticeFilter,type PracticeMode,type PracticePick,type PracticePlatform} from '@/lib/domain/practice-picker';
import {revisionTask} from '@/lib/domain/revision-lists';
import {recallLabels} from '@/lib/domain/practice-schedule';
import type {Workspace} from '@/lib/domain/types';
import Dialog from './Dialog';
import OrbitSelect from './OrbitSelect';
import PlatformIcon from './PlatformIcon';
import {reviewDate} from './PracticeReviewControls';

const modes:Record<PracticeMode,string>={mixed:'Any practice',revision:'Due revision',fresh:'New practice',upsolve:'Contest upsolve'};
type Options=Omit<PracticeFilter,'day'|'offered'|'excluded'|'reviewedThisSession'>;
export type PracticeSession={day:string;startedAt:string;offered:Map<string,number>;dismissed:string[];options:Options};
export default function PracticePicker({s,day,session,updateSession,close,open,revise,busy,mutate}:{
 s:Workspace;day:string;session:PracticeSession;updateSession:(update:(previous:PracticeSession)=>PracticeSession)=>void;close:(restore:boolean)=>void;open:(kind:string,id:string)=>void;revise:(id:string,calendarTaskId?:string)=>void;busy:boolean;
 mutate:(path:string,payload:Record<string,unknown>)=>Promise<Workspace|null|undefined>;
}){
 const selectedListAvailable=!session.options.listId||s.revisionLists?.some(list=>list.id===session.options.listId&&!list.archivedAt);
 const options=selectedListAvailable?session.options:{...session.options,listId:undefined};
 const [skips,setSkips]=useState<string[]>([]),[message,setMessage]=useState('');
 const contests=practiceContests(s.attempts),lists=s.revisionLists?.filter(list=>!list.archivedAt)||[];
 const activeDay=session.day===day;
 const reviewedThisSession=activeDay&&(Object.values(s.practiceReviews||{}).some(review=>review.lastRecall&&review.lastRecall.at>=session.startedAt)||s.tasks.some(task=>task.completion&&task.completion.at>=session.startedAt&&revisionTask(task)));
 const pick=pickPractice(s,{...options,day,offered:activeDay?session.offered:undefined,excluded:activeDay?[...session.dismissed,...skips]:[],reviewedThisSession});
 function find(filters:Options){
  setMessage('');updateSession(previous=>({...previous,options:filters}));
 }
 function next(current:PracticePick,dismiss=false){
  const excluded=[...skips,current.identity];
  const timestamp=Date.now();
  updateSession(previous=>({...previous,offered:new Map(previous.offered).set(current.identity,timestamp),dismissed:dismiss?[...previous.dismissed,current.identity]:previous.dismissed}));
  setSkips(excluded);
  setMessage('');
 }
 function start(current:PracticePick){
  const timestamp=Date.now();
  updateSession(previous=>({...previous,offered:new Map(previous.offered).set(current.identity,timestamp)}));
  close(false);
  if(current.mode==='revision')revise(current.problem.id,current.taskId);
  else open('problem',current.problem.id);
 }
 async function snooze(current:PracticePick){
  const review=s.practiceReviews?.[current.identity];
  if(!review||current.taskId)return;
  if(await mutate('practice-review',{action:'snooze',until:addDays(day,1),problemId:current.problem.id,expectedVersion:review.version,operationId:crypto.randomUUID()})){
   const excluded=[...skips,current.identity];setSkips(excluded);setMessage('Snoozed until tomorrow.');
  }else setMessage('The snooze could not be saved. Check the revision date and try again.');
 }
 const activeSession=s.sessions.find(session=>!session.endedAt),activeTask=s.tasks.find(task=>task.id===activeSession?.taskId);
 return <Dialog title="Pick for me" onClose={()=>close(true)}><div className="practice-picker">
  {pick?<div className="practice-choice" aria-live="polite">
   <span className="problem-platform"><PlatformIcon provider={practicePlatform(pick.identity)}/>{pick.mode==='revision'?'Revision':pick.mode==='upsolve'?'Contest upsolve':'New practice'}</span>
   <h3>{pick.problem.title}</h3>
   <p className="quiet-note">{[practicePlatform(pick.identity)==='leetcode'?'LeetCode':practicePlatform(pick.identity)==='codeforces'?'Codeforces':'Saved problem',
    pick.date?reviewDate(pick.date):null,practiceDifficulty(pick.problem)!=='unknown'?practiceDifficulty(pick.problem).replace(/^./,c=>c.toUpperCase()):null,pick.estimatedMinutes?Math.ceil(pick.estimatedMinutes)+' min estimated':null].filter(Boolean).join(' · ')}</p>
   <div className="practice-actions"><button type="button" className="button primary" onClick={()=>start(pick)}>{pick.mode==='revision'?'Revise':'Open problem'} <ArrowRight size={16}/></button><button type="button" className="button secondary" onClick={()=>next(pick)}><Shuffle size={15}/>Another problem</button></div>
   <details className="practice-reason"><summary>Why this one?</summary><p className="quiet-note">{pick.reason}</p>
    {pick.recallEvidence&&<p className="quiet-note"><button type="button" className="text-button" onClick={()=>{close(false);open('problem',pick.recallEvidence!.problemId);}}>{pick.recallEvidence.title} · {reviewDate(today(new Date(pick.recallEvidence.at)))} · {recallLabels[pick.recallEvidence.outcome]}</button></p>}
    {pick.evidence.length>0&&<ul>{pick.evidence.map(a=><li key={a.id}><button type="button" className="text-button" onClick={()=>{close(false);open('attempt-view',a.id);}}>{a.title} · {reviewDate(today(new Date(a.timestamp)))}</button></li>)}</ul>}
   </details>
   <div className="practice-actions"><button type="button" className="text-button" onClick={()=>next(pick,true)}>Hide for this session</button>
    {pick.mode==='revision'&&!pick.taskId&&s.practiceReviews?.[pick.identity]&&<button type="button" className="text-button" disabled={busy} onClick={()=>void snooze(pick)}>Snooze until tomorrow</button>}
   </div>
  </div>:<div className="practice-choice" aria-live="polite"><h3>No match yet</h3><p className="quiet-note">{options.maxMinutes!==undefined?'Try removing the time limit to include problems with unknown durations.':options.mode==='upsolve'?'Choose a contest with an unsolved problem saved in Tracker.':'Try a saved list, choose a platform and difficulty, or add a problem to your revision schedule.'}</p>
   {options.maxMinutes!==undefined&&<button type="button" className="button secondary" onClick={()=>{setSkips([]);find({...options,maxMinutes:undefined});}}>Show without time limit</button>}
   {skips.length>0&&<button type="button" className="text-button" onClick={()=>{setSkips([]);setMessage('');}}>Reset skipped problems</button>}
  </div>}
  {message&&<p className="quiet-note" role="status">{message}</p>}
  <details className="practice-options" open={!pick||undefined}><summary>Practice options</summary>
   <div className="practice-fields">
    <label>Type<OrbitSelect aria-label="Practice type" value={options.mode} onChange={e=>find({...options,mode:e.target.value as PracticeMode})}>{Object.entries(modes).map(([value,label])=><option key={value} value={value}>{label}</option>)}</OrbitSelect></label>
    <label>Platform<OrbitSelect aria-label="Practice platform" value={options.platform} onChange={e=>find({...options,platform:e.target.value as PracticePlatform})}><option value="any">Any platform</option><option value="leetcode">LeetCode</option><option value="codeforces">Codeforces</option></OrbitSelect></label>
    <label>Difficulty<OrbitSelect aria-label="Practice difficulty" value={options.difficulty||''} onChange={e=>find({...options,difficulty:e.target.value||undefined})}><option value="">Any difficulty</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></OrbitSelect></label>
    <label>Time available<OrbitSelect aria-label="Time available" value={String(options.maxMinutes||'')} onChange={e=>find({...options,maxMinutes:Number(e.target.value)||undefined})}><option value="">Any duration</option>{[15,30,45,60,90].map(minutes=><option key={minutes} value={minutes}>{minutes+' minutes'}</option>)}</OrbitSelect></label>
    {lists.length>0&&<label>Saved list<OrbitSelect aria-label="Saved list" value={options.listId||''} onChange={e=>find({...options,listId:e.target.value||undefined})}><option value="">All tracked problems</option>{lists.map(list=><option key={list.id} value={list.id}>{list.name}</option>)}</OrbitSelect></label>}
    {(options.mode==='mixed'||options.mode==='upsolve')&&contests.length>0&&<label>Codeforces contest<OrbitSelect aria-label="Codeforces contest" value={options.contest||''} onChange={e=>find({...options,contest:e.target.value||undefined})}><option value="">None selected</option>{contests.map(id=><option key={id} value={id}>{'Contest #'+id}</option>)}</OrbitSelect></label>}
   </div>
  </details>
  {activeTask&&<button type="button" className="text-button" onClick={()=>{close(false);open('task',activeTask.id);}}>Resume {activeTask.title}</button>}
 </div></Dialog>;
}
