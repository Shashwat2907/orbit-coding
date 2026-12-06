'use client';
import {useMemo,useState,type Ref} from 'react';
import {ChevronLeft,ChevronRight,ListChecks,RefreshCw,Route,Undo2} from 'lucide-react';
import type {Workspace,Proposal} from '@/lib/domain/types';
import {addDays,capacity,complete,maintenance,today} from '@/lib/domain/planning';
import {formatCalendarDay as date} from '@/lib/domain/date-format';
import {roadmapWeek,type RoadmapTrack} from '@/lib/domain/roadmap';
import TaskRow from './TaskRow';

const duration=(m:number)=>m>=60?`${Math.floor(m/60)}h${m%60?' '+Math.round(m%60)+'m':''}`:`${Math.round(m)}m`;
type Props={s:Workspace;day:string;setDay:(day:string)=>void;busy:boolean;open:(kind:string,id:string)=>void;recover:()=>void;reviewProposal:(p:Proposal)=>void;mutate:(path:string,payload:Record<string,unknown>)=>unknown;headingRef:Ref<HTMLHeadingElement>;backToDay:()=>void;taskUnavailable:boolean};

export default function WeeklyPlan({s,day,setDay,busy,open,recover,reviewProposal,mutate,headingRef,backToDay,taskUnavailable}:Props){
 const [track,setTrack]=useState<RoadmapTrack>('all');
 const week=useMemo(()=>roadmapWeek(s,day,track),[s,day,track]),current=today();
 const pending=s.proposals.filter(p=>p.status==='pending'),history=s.proposals.filter(p=>p.status!=='pending').slice(-5).reverse();
 return <div className="roadmap-workspace">
  <div className="page-heading roadmap-heading"><div><h1 ref={headingRef} tabIndex={-1}>Weekly plan</h1><button className="text-button" onClick={backToDay}><ChevronLeft size={16}/>Back to day plan</button></div><div className="roadmap-actions"><button className="button secondary" onClick={()=>open('revision-list',s.revisionLists?.find(list=>!list.archivedAt)?.id||'')}><ListChecks size={16}/>Plan revisions</button><button className="button secondary" disabled={busy} onClick={recover}><RefreshCw size={16}/>Recover unfinished work</button></div></div>
  {taskUnavailable&&<p className="alert" role="status">This task is unavailable.</p>}
  {pending.map(p=><button className="proposal-banner" key={p.id} onClick={()=>reviewProposal(p)}><Route size={18}/><span><strong>{p.title}</strong><small>{p.moves.length} proposed moves · no dates changed yet</small></span><span>Review<ChevronRight size={16}/></span></button>)}
  <div className="roadmap-toolbar"><div className="week-controls"><button className="icon-button" aria-label="Previous week" onClick={()=>setDay(addDays(day,-7))}><ChevronLeft size={18}/></button><h2>{date(week.start,{day:'numeric',month:'short'})} – {date(week.end,{day:'numeric',month:'short',year:'numeric'})}</h2><button className="icon-button" aria-label="Next week" onClick={()=>setDay(addDays(day,7))}><ChevronRight size={18}/></button><button className="text-button" onClick={()=>setDay(current)}>This week</button></div><div className="segmented" role="group" aria-label="Weekly plan track">{([['all','Both'],['dsa','DSA'],['web','Dev']] as const).map(([id,label])=><button key={id} className={track===id?'selected':''} aria-pressed={track===id} onClick={()=>setTrack(id)}>{label}</button>)}</div></div>
  <div className="roadmap-context"><p>{week.total?`${week.completed} of ${week.total} planned tasks complete`:'No tasks planned for this week'}{track!=='all'&&` · ${track==='dsa'?'DSA':'Development'}`}</p><p>{week.total?'Open a task to record progress or complete its learning check.':'Choose another week or plan recalls from your revision lists.'}</p></div>
  <div className="roadmap-week">{week.days.map(({date:d,tasks})=><section key={d} className={'roadmap-day'+(d===current?' is-today':'')} aria-labelledby={'roadmap-day-'+d}><div className="roadmap-day-heading"><h3 id={'roadmap-day-'+d}>{date(d,{weekday:'short'})}<strong>{date(d,{day:'numeric',month:'short'})}</strong></h3>{d===current&&<span className="roadmap-today">Today</span>}<span>{duration(capacity(s,d))} study budget{maintenance(d)?' · maintenance':''}</span></div><div className="roadmap-day-tasks">{tasks.map(t=><TaskRow task={t} open={open} actionLabel={t.status==='solved'?'Review learning':complete(t)?'View task':'Open task'} key={t.id}/>)}{!tasks.length&&<p className="roadmap-empty">{track==='all'?'Nothing planned.':`No ${track==='dsa'?'DSA':'development'} tasks planned.`}</p>}</div></section>)}</div>
  <p className="roadmap-footnote">Study budget is total daily capacity. Planned dates include continuation work; open a task for its allocated time.</p>
  <section className="roadmap-history" aria-labelledby="roadmap-history-title"><div className="section-header"><h2 id="roadmap-history-title">Schedule history</h2><span>Changes stay in your hands</span></div>{history.length?history.map(p=><div className="history-row" key={p.id}><span>{p.title}<small>{p.status.replace(/^./,c=>c.toUpperCase())} · {p.moves.length} moves</small></span>{p.status==='accepted'&&<button className="button secondary" disabled={busy} onClick={()=>mutate(p.revisionPlan?'revision-plans':'plans',{action:'undo',proposalId:p.id})}><Undo2 size={15}/>Undo</button>}</div>):<p className="quiet-note">Accepted, dismissed and undone proposals will appear here. Previewing a plan does not change your dates.</p>}</section>
 </div>;
}
