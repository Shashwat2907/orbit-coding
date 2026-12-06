'use client';
import {useEffect,useRef,useState} from 'react';
import {ArrowUpRight,ChevronLeft,ChevronRight,GitBranch,Search} from 'lucide-react';
import type {DevelopmentChange,Session,Task,Workspace} from '@/lib/domain/types';
import type {developmentPage} from '@/lib/domain/development';
import {resourceUrl} from '@/lib/domain/resource-learning';
import {formatCalendarDay} from '@/lib/domain/date-format';
import Dialog from './Dialog';
import OrbitSelect from './OrbitSelect';

type Open=(kind:string,id:string)=>void;
type Page=ReturnType<typeof developmentPage>;
type Commit={change:DevelopmentChange;files:(DevelopmentChange['files'][number]&{patch?:string})[];snapshotWarning?:string};
const timestamp=(at:string)=>new Date(at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'});
const status=(value:string)=>value.replaceAll('_',' ').replace(/^./,letter=>letter.toUpperCase());
const calendarDate=(day:string)=>formatCalendarDay(day,{day:'numeric',month:'short',year:'numeric'});

function useArchiveRead<T>(url:string,revision:number,delay=0){
 const [retry,setRetry]=useState(0);
 const key=url+'|'+revision+'|'+retry;
 const [read,setRead]=useState<{key:string;value?:T;error?:string}>({key:''});
 useEffect(()=>{
  const controller=new AbortController();
  const timer=setTimeout(async()=>{
   try{
    const response=await fetch(url,{signal:controller.signal});
    const value=await response.json() as T&{error?:string};
    if(!response.ok)throw new Error(value.error||'The archived record could not load.');
    if(!controller.signal.aborted)setRead({key,value});
   }catch(error){
    if(!controller.signal.aborted)setRead({key,error:error instanceof Error?error.message:'The archived record could not load.'});
   }
  },delay);
  return()=>{clearTimeout(timer);controller.abort();};
 },[url,key,delay]);
 return {value:read.key===key?read.value:undefined,error:read.key===key?read.error:undefined,previous:read.value,retry:()=>setRetry(current=>current+1)};
}

function Paging({offset,next,onPage,label}:{offset:number;next:number|null;onPage:(offset:number)=>void;label:string}){
 if(!offset&&next===null)return null;
 return <div className="development-pagination">
  <button className="button secondary" disabled={offset===0} onClick={()=>onPage(Math.max(0,offset-40))}>Previous {label}</button>
  <button className="button secondary" disabled={next===null} onClick={()=>{if(next!==null)onPage(next);}}>Next {label}</button>
 </div>;
}

function DevelopmentActivity({revision,open,taskId}:{revision:number;open:Open;taskId?:string}){
 const [query,setQuery]=useState(''),[repo,setRepo]=useState(''),[offset,setOffset]=useState(0);
 const params=new URLSearchParams({query,repo,offset:String(offset)});
 if(taskId)params.set('task',taskId);
 const {value,error,retry,previous}=useArchiveRead<Page>('/api/development?'+params,revision,150);
 return <section className="development-activity" aria-label="Recorded commits">
  <div className="section-header"><h2>{taskId?'Linked commits':'Recorded commits'}</h2></div>
  {!taskId&&<div className="development-filters">
   <label className="inline-search"><Search size={16}/><input maxLength={200} aria-label="Search recorded commits" placeholder="Commit, file, repository or reflection…" value={query} onChange={e=>{setQuery(e.target.value);setOffset(0);}}/></label>
   <label>Repository<OrbitSelect aria-label="Recorded repository" value={repo} onChange={e=>{setRepo(e.target.value);setOffset(0);}}>
    <option value="">All repositories</option>{(value?.repos||previous?.repos||[]).map(name=><option key={name} value={name}>{name}</option>)}
   </OrbitSelect></label>
  </div>}
  {error?<div role="alert"><p>{error}</p><button className="button secondary" onClick={retry}>Retry commits</button></div>:!value?<p role="status">Loading recorded commits…</p>:<>
   <p className="quiet-note" role="status">{value.total?`${value.offset+1}–${value.offset+value.items.length} of ${value.total} matching commits`:value.retained?'No commits match these filters.':'No commits were saved.'}</p>
   <div className="commit-feed">{value.items.map(change=><button className="commit-row" key={change.id} onClick={()=>open('development',change.id)}>
    <GitBranch size={17}/><span><strong>{change.message.split('\n')[0]}</strong><small>{change.repo} · {timestamp(change.timestamp)}</small></span><ChevronRight size={15}/>
   </button>)}</div>
   <Paging offset={offset} next={value.next} onPage={setOffset} label="commits"/>
  </>}
 </section>;
}

function ArchivedSessions({tasks,revision,taskId,open}:{tasks:Task[];revision:number;taskId?:string;open:Open}){
 const [offset,setOffset]=useState(0);
 const params=new URLSearchParams({sessions:'1',offset:String(offset)});
 if(taskId)params.set('task',taskId);
 const {value,error,retry}=useArchiveRead<{items:Session[];next:number|null}>('/api/development?'+params,revision);
 return <section aria-label="Archived focus sessions">
  <h3>Focus sessions</h3>
  {error?<div role="alert"><p>{error}</p><button className="button secondary" onClick={retry}>Retry sessions</button></div>:!value?<p role="status">Loading sessions…</p>:<>
   {!value.items.length&&<p className="quiet-note">No sessions were recorded.</p>}
   <div className="task-list">{value.items.map(session=><button key={session.id} className="task-row" onClick={()=>open('archived-session',session.id)}>
    <span className="task-copy"><strong>{tasks.find(task=>task.id===session.taskId)?.title||'Development session'}</strong><small>{timestamp(session.startedAt)} · {session.endedAt?`${Math.round(session.seconds/60)}m recorded`:session.resumedAt?'Timer open':'Timer paused'}</small></span><ChevronRight size={16}/>
   </button>)}</div>
   <Paging offset={offset} next={value.next} onPage={setOffset} label="sessions"/>
  </>}
 </section>;
}

export function ArchivedCommit({s,id,open,close}:{s:Workspace;id:string;open:Open;close:()=>void}){
 const {value,error,retry}=useArchiveRead<Commit>('/api/development?id='+encodeURIComponent(id),s.revision);
 const change=value?.change;
 const linked=[...new Set([...(change?.taskIds||[]),...(change?.learningLinks||[]).map(link=>link.taskId)])];
 return <Dialog title={change?.message.split('\n')[0]||'Archived commit'} onClose={close} wide>
  {error?<div role="alert"><p>{error}</p><button className="button secondary" onClick={retry}>Retry commit</button></div>:!value||!change?<p role="status">Loading the recorded commit…</p>:<>
   <div className="detail-meta"><GitBranch size={16}/>{change.repo}<code>{change.sha.slice(0,7)}</code><span>{timestamp(change.timestamp)}</span>
    {resourceUrl.safeParse(change.url).success&&<a className="text-button" href={change.url} target="_blank" rel="noreferrer">Open commit<ArrowUpRight size={14}/></a>}
   </div>
   {change.message.includes('\n')&&<p className="archived-note">{change.message.split('\n').slice(1).join('\n').trim()}</p>}
   <div className="development-review-grid">
    <section className="commit-files"><h3>Changed files</h3>
     {value.snapshotWarning&&<div role="status"><p>{value.snapshotWarning}</p><button className="button secondary" onClick={retry}>Retry saved snapshot</button></div>}
     {value.files.map(file=><details key={file.filename}><summary><code>{file.filename}</code><span>+{file.additions} / −{file.deletions}</span></summary>
      {file.patch?<pre className="source-code">{file.patch}</pre>:<p className="quiet-note">{value.snapshotWarning?'Text snapshot unavailable.':'No text diff was recorded for this file.'}</p>}
     </details>)}
     {!value.files.length&&<p className="quiet-note">No changed-file details were recorded.</p>}
    </section>
    <section className="learning-link"><h3>Saved reflections</h3>
     {change.reflection&&<p className="archived-note">{change.reflection}</p>}
     {!linked.length&&!change.reflection&&<p className="quiet-note">No reflection was recorded.</p>}
     {linked.map(taskId=>{
      const task=s.tasks.find(task=>task.id===taskId);
      const reflection=change.learningLinks?.find(link=>link.taskId===taskId)?.reflection;
      return <div className="development-linked" key={taskId}>
       {task?<button className="text-button" onClick={()=>open('task',task.id)}>{task.title}<ChevronRight size={14}/></button>:<p>Linked task unavailable</p>}
       {reflection&&<p className="archived-note">{reflection}</p>}
      </div>;
     })}
    </section>
   </div>
  </>}
 </Dialog>;
}

export function ArchivedTask({s,task,open,close}:{s:Workspace;task:Task;open:Open;close:()=>void}){
 const unit=task.learningUnit,allocations=(s.studyBlocks||[]).filter(block=>block.taskId===task.id);
 return <Dialog title={task.title} onClose={close} wide>
  <p className="detail-meta">Archived development · {status(task.status)}{task.date&&' · '+calendarDate(task.date)} · {Math.round(task.logged)}m recorded</p>
  {task.topic&&<p>{task.topic}</p>}
  {task.completion&&<p className="quiet-note">Outcome saved {timestamp(task.completion.at)} · {task.completion.source==='self_reported'?'Self-reported':'Confirmed against captured evidence'}</p>}
  {resourceUrl.safeParse(task.resource).success&&<a className="text-button" href={task.resource} target="_blank" rel="noreferrer">Open {task.resourceTitle||'resource'}<ArrowUpRight size={14}/></a>}
  {(task.criteria||task.minimum)&&<section><h3>Learning outcome</h3><p className="archived-note">{task.criteria||task.minimum}</p></section>}
  {task.instructions&&<section><h3>Steps</h3><ul>{task.instructions.split('\n').filter(Boolean).map((line,index)=><li key={index}>{task.completedSteps?.includes(index)&&'Completed · '}{line.replace(/^\d+[.)]\s*/,'')}</li>)}</ul></section>}
  {task.notes&&<section><h3>Saved notes</h3><p className="archived-note">{task.notes}</p></section>}
  {task.evidence&&<section><h3>Saved evidence</h3><p className="archived-note">{task.evidence}</p></section>}
  {allocations.length>0&&<section><h3>Recorded allocations</h3><ul>{allocations.map(block=><li key={block.id}>{calendarDate(block.date)} · {block.time} · {block.minutes}m</li>)}</ul></section>}
  {unit&&<details><summary>Saved resource learning</summary>
   <p className="archived-note">{unit.goal}</p>{unit.example&&<p className="archived-note">{unit.example}</p>}
   {unit.lessons.map(lesson=><section key={lesson.id}><h3><a href={lesson.url} target="_blank" rel="noreferrer">{lesson.title}</a></h3><p className="archived-note">{lesson.summary}</p>
    {unit.progress[lesson.id]?.studiedAt&&<p className="quiet-note">Studied {timestamp(unit.progress[lesson.id].studiedAt!)}</p>}
    {unit.progress[lesson.id]?.resume&&<p className="archived-note">{unit.progress[lesson.id].resume}</p>}
   </section>)}
   <h3>Recall checks</h3>{unit.recall.map(question=><div key={question.id}><strong>{question.prompt}</strong><p className="archived-note">{unit.answers[question.id]||'No answer saved.'}</p></div>)}
   {unit.practice.length>0&&<ul>{unit.practice.map(practice=><li key={practice.id}><a href={practice.url} target="_blank" rel="noreferrer">{practice.title}</a></li>)}</ul>}
  </details>}
  <DevelopmentActivity revision={s.revision} open={open} taskId={task.id}/>
  <ArchivedSessions tasks={s.tasks} revision={s.revision} taskId={task.id} open={open}/>
 </Dialog>;
}

export default function DevelopmentWorkspace({s,back,open}:{s:Workspace;back:()=>void;open:Open}){
 const [query,setQuery]=useState(''),[limit,setLimit]=useState(40);
 const heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{heading.current?.focus({preventScroll:true});},[]);
 const tasks=s.tasks.filter(task=>task.track==='web');
 const matches=tasks.filter(task=>[task.title,task.topic,task.id].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 return <div className="development-archive">
  <div className="page-heading"><div><h1 ref={heading} tabIndex={-1}>Archived development</h1><button className="text-button" onClick={back}><ChevronLeft size={16}/>Back to Profile</button></div></div>
  <p className="quiet-note">Read-only tasks, focus sessions and commits saved in your workspace.</p>
  <section className="dev-active"><h2>Development tasks</h2>
   {tasks.length>0&&<label className="inline-search"><Search size={16}/><input aria-label="Search archived tasks" placeholder="Task or topic…" value={query} onChange={event=>{setQuery(event.target.value);setLimit(40);}}/></label>}
   <div className="task-list">{matches.slice(0,limit).map(task=><button className="task-row" key={task.id} onClick={()=>open('task',task.id)}>
    <span className="task-copy"><strong>{task.title}</strong><small>{[task.topic,task.date&&calendarDate(task.date),status(task.status)].filter(Boolean).join(' · ')}</small></span><ChevronRight size={16}/>
   </button>)}</div>
   {!matches.length&&<p className="quiet-note">{tasks.length?'No archived tasks match your search.':'No development tasks were saved.'}</p>}
   {matches.length>limit&&<button className="button secondary" onClick={()=>setLimit(current=>current+40)}>Show more tasks</button>}
  </section>
  <ArchivedSessions tasks={tasks} revision={s.revision} open={open}/>
  <DevelopmentActivity revision={s.revision} open={open}/>
 </div>;
}
