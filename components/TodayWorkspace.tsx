'use client';
import {formatCalendarDay} from '@/lib/domain/date-format';
import {ChevronLeft, ChevronRight, Clock3, GitBranch, Pause, Play, Settings2} from 'lucide-react';
import {memo, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {LayoutGroup,motion,useReducedMotion} from 'motion/react';
import type {Task, Workspace, Proposal} from '@/lib/domain/types';
import {addDays, weekday, maintenance, complete, remaining, ready, today} from '@/lib/domain/planning';
import {dailyAgenda} from '@/lib/domain/daily-agenda';
import SessionClock from './SessionClock';
import {OrbyMark} from './Orby';
import PlatformIcon from './PlatformIcon';
import {learningAttempt} from '@/lib/domain/learning-evidence';
import {dashboardNextTask,observedTime,type DashboardActivity} from '@/lib/domain/dashboard';
import {learningQueue} from '@/lib/domain/learning-queue';

const date = (d:string, options:Intl.DateTimeFormatOptions) => formatCalendarDay(d,options);
const duration = (m:number) => m >= 60 ? `${Math.floor(m/60)}h${m%60?' '+Math.round(m%60)+'m':''}` : `${Math.round(m)}m`;
type Props = {askOrby?:(taskId:string)=>void;reviewProposal:(p:Proposal)=>void;s:Workspace;day:string;setDay:(day:string)=>void;browseTasks:()=>void;filter:string;setFilter:(filter:string)=>void;busy:boolean;adjust:()=>void;navigate:(view:string)=>void;open:(kind:string,id:string)=>void;createPlan:()=>void;recoverPlan:()=>void;mutate:(path:string,payload:Record<string,unknown>)=>unknown;renderTask:(task:Task)=>ReactNode;};

export default memo(function TodayWorkspace(p:Props) {
  const {s,day,setDay,busy} = p,reduced=useReducedMotion();
  const active = s.sessions.find(x=>!x.endedAt);
  const choice=dashboardNextTask(s,day,p.filter),next=choice?.task,needsCheck=choice?.kind==='learning_check';
  const agenda = useMemo(()=>dailyAgenda(s,day),[s,day]);
  const queue=useMemo(()=>learningQueue(s,day),[s,day]);
  const week = addDays(day,-((weekday(day)+6)%7));
  const isToday = day===today();
  const picker=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const group=picker.current;if(!group)return;
    const reveal=()=>{const selected=group.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');if(selected)group.scrollLeft=selected.offsetLeft-(group.clientWidth-selected.offsetWidth)/2;};
    reveal();const resize=new ResizeObserver(reveal);resize.observe(group);return()=>resize.disconnect();
  },[day]);
  const [observation,setObservation]=useState<{data?:DashboardActivity;error?:string}>({});
  useEffect(()=>{
    const controller=new AbortController();let pending=false;
    const update=async()=>{
      if(document.hidden||pending)return;pending=true;
      try{const r=await fetch('/api/workspace?day='+day,{signal:controller.signal});const value=await r.json() as DashboardActivity&{error?:string};if(!r.ok)throw new Error(value.error||'Activity refresh failed.');if(!controller.signal.aborted)setObservation({data:value});}
      catch{if(!controller.signal.aborted)setObservation(previous=>({...previous,error:'Activity refresh unavailable; showing cached records.'}));}
      finally{pending=false;}
    };
    void update();const interval=setInterval(update,30000);const focus=()=>void update();window.addEventListener('focus',focus);
    return()=>{controller.abort();clearInterval(interval);window.removeEventListener('focus',focus);};
  },[day,s.revision]);
  const observed=observation.data?.day===day?observation.data:undefined;
  const editing=observed?.capturedSeconds??null;
  const cached=s.attempts.filter(a=>learningAttempt(a)&&today(new Date(a.timestamp))===day).sort((a,b)=>b.timestamp.localeCompare(a.timestamp));
  const recent=observed?.recentAttempts||cached.slice(0,4);
  const cachedCommits=(s.development||[]).filter(c=>today(new Date(c.timestamp))===day);
  const commits=observed?.recentCommits||cachedCommits.slice(0,2);
  const recognized=observed?observed.submissions+observed.commits:cached.length+cachedCommits.length;
  const focusMinutes=s.sessions.filter(x=>today(new Date(x.startedAt))===day).reduce((n,x)=>n+x.seconds/60,0);
  const entries=agenda.entries.filter(e=>!e.task||p.filter==='all'||e.task.track===p.filter);
  const unallocated=agenda.unallocated.filter(t=>p.filter==='all'||t.track===p.filter);
  const taskInstruction=next?.instructions.split('\n')[0].replace(/^\d+[.)]\s*/,'')||'';
  const savedNote=next?.notes.trim();
  const completionContext=next?.criteria.trim();
  const noteContext=savedNote||completionContext;
  const noteTitle=savedNote?'Where you left off':'Before you finish';
  const scheduledCount=entries.filter(e=>e.task).length;
  return <div className="daily-workspace">
    <header className="day-heading">
      <div><h1>{isToday?'Today':'Your agenda'}</h1><div className="day-caption">{date(day,{weekday:'long',day:'numeric',month:'long'})}{!isToday&&<span>Viewing another day</span>}</div>{maintenance(day)&&<p>A light study day. Your exams take priority.</p>}</div>
      <div className="day-tools">{!isToday&&<button className="button secondary" onClick={()=>setDay(today())}>Back to today</button>}<button className="button secondary" aria-label="Availability" onClick={p.adjust}><Settings2 size={16}/><span>Availability</span></button></div>
    </header>
    {!s.setupAcknowledged&&<div className="schedule-setup"><div><strong>Review your study schedule</strong><p>Preview allocations before accepting changes to your study schedule.</p></div><button className="button secondary" disabled={busy} onClick={p.createPlan}>Preview schedule<ChevronRight size={16}/></button></div>}
    {next&&isToday&&<section className="focus-workbench" aria-label={needsCheck?'Learning check':active?'Active session':'Next ready task'}>
      <div className="current-work">
        <div className="current-work-heading"><span className="focus-status"><span className={'track-indicator '+next.track}/>{needsCheck?'Accepted · learning check':active?(active.resumedAt?'In focus':'Session paused'):'Ready when you are'}</span><span className="current-track">{next.track==='dsa'?'DSA':'Development'}</span></div>
        <h2><button className="current-task-title" onClick={()=>p.open('task',next.id)}>{next.title}<ChevronRight size={22}/></button></h2>
        <p>{taskInstruction}</p>
        <div className="current-work-actions">
          {needsCheck?<><button className="button primary" onClick={()=>p.open('task',next.id)}>Review learning<ChevronRight size={16}/></button>{active&&<SessionClock session={active}/>}<span className="current-duration">Review the outcome before marking it complete</span></>
          :active?<><SessionClock session={active}/><button className="button primary" disabled={busy} onClick={()=>p.mutate('sessions',{action:active.resumedAt?'pause':'resume',sessionId:active.id})}>{active.resumedAt?<Pause size={16}/>:<Play size={16}/>} {active.resumedAt?'Pause':'Resume'}</button><button className="text-button" onClick={()=>p.open('task',next.id)}>Finish session</button></>
          :<><button className="button primary" disabled={busy||!ready(next,s.tasks)||complete(next)} onClick={()=>p.mutate('sessions',{action:'start',taskId:next.id})}><Play size={16}/>Start focus</button><button className="text-button" onClick={()=>p.open('task',next.id)}>View task</button><span className="current-duration">Up to {duration(Math.min(120,remaining(next)))}</span></>}
        </div>
      </div>
      <div className="focus-context">
        <section className="focus-note" aria-label={savedNote?'Saved task note':'Completion criteria'}><div className="focus-note-heading"><h3>{noteTitle}</h3><button className="text-button" onClick={()=>p.open('task',next.id)}>Open task<ChevronRight size={14}/></button></div>{noteContext?<div className="focus-note-paper"><p>{noteContext}</p></div>:<p className="focus-context-empty">No saved note or completion criteria yet. Open the task to add your context.</p>}</section>
        {p.askOrby&&<button className="focus-orby" onClick={()=>p.askOrby?.(next.id)}><OrbyMark/><span><strong>Think it through with Orby</strong><small>Bring this task into the conversation</small></span><ChevronRight size={16}/></button>}
      </div>
    </section>}
    {!next&&isToday&&<section className="dashboard-ready-empty" aria-label="No ready task"><h2>Room for your next idea.</h2><p>{s.tasks.length?'No ready task for today. Your remaining tasks may be completed, scheduled for another day, or waiting on prerequisites.':'Your roadmap is empty. Add or import the work you want to plan.'}</p><button className="button primary" onClick={p.browseTasks}>Browse roadmap<ChevronRight size={16}/></button></section>}
    <div className="dashboard-layout">
      <section className="agenda-column" aria-label="Daily agenda">
        <div className="agenda-heading"><div><h2>Your plan</h2><p>{scheduledCount} scheduled {scheduledCount===1?'block':'blocks'}{unallocated.length>0?` · ${unallocated.length} awaiting a time`:''}</p></div><div className="segmented">{[['all','All work'],['dsa','DSA'],['web','Dev']].map(([id,label])=><button key={id} aria-pressed={p.filter===id} className={p.filter===id?'selected':''} onClick={()=>p.setFilter(id)}>{label}</button>)}</div></div>
        <div className="day-picker"><button className="icon-button" aria-label="Previous week" onClick={()=>setDay(addDays(day,-7))}><ChevronLeft size={16}/></button><LayoutGroup id="day-picker"><div className="day-picker-days" ref={picker}>{Array.from({length:7},(_,i)=>addDays(week,i)).map(d=><button key={d} className={d===day?'selected':''} aria-pressed={d===day} onClick={()=>setDay(d)}>{d===day&&<motion.span className="day-picker-selection" layoutId="selection" layoutDependency={day} transition={reduced?{duration:0}:{duration:.15,ease:[.77,0,.175,1]}}/>}<span>{date(d,{weekday:'short'})}</span><strong>{Number(d.slice(-2))}</strong><i className={d===today()?'today-indicator':''}/></button>)}</div></LayoutGroup><button className="icon-button" aria-label="Next week" onClick={()=>setDay(addDays(day,7))}><ChevronRight size={16}/></button></div>
        <div className="agenda-timeline">{entries.map(e=><div key={e.id} className={'agenda-slot '+(e.task?'allocated':'available')}><div className="agenda-time"><strong>{e.start}</strong><span>{e.end}</span></div>{e.task?<button className={'agenda-block '+e.task.track} onClick={()=>p.open('task',e.task!.id)}><span className="agenda-block-track">{e.task.track==='dsa'?'DSA':'Development'}{e.continuation?' · continuation':''}{e.buffer?' · buffer':''}</span><strong>{e.task.title}</strong><span className="agenda-block-outcome">{complete(e.task)?'Completed':e.task.status==='solved'?'Solved · learning check remains':duration(e.minutes)}<ChevronRight size={16}/></span></button>:<div className="agenda-free"><span>Available study window</span><small>{duration(e.minutes)} unallocated</small></div>}</div>)}{!entries.length&&<div className="agenda-no-windows"><Clock3 size={24}/><h3>No available study windows</h3><p>Review today’s commitments or keep the day protected.</p><button className="text-button" onClick={p.adjust}>Adjust availability</button></div>}</div>
      {unallocated.length>0&&<section className="unallocated-tasks"><div className="section-header"><h3>Tasks awaiting time allocation</h3><span>{unallocated.length}</span></div><p className="quiet-note">These tasks have a date, but no approved clock time yet.</p>{unallocated.slice(0,4).map(t=>p.renderTask(t))}</section>}
        <button className="browse-tasks" onClick={p.browseTasks}>Browse all tasks<span>{s.tasks.filter(t=>!t.savedResource).length} in your roadmap<ChevronRight size={15}/></span></button>
      </section>
      <aside className="learning-column" aria-label="Learning and revision">
      {(queue.missed.length>0||queue.checks.length>0||queue.revisions.length>0)&&<section className="learning-next" aria-label="Recovery and revision"><div className="section-header"><h2>Recovery & revision</h2><span>{queue.revisions.filter(r=>r.state==='due').length} recall checks due</span></div>{queue.checks.slice(0,3).map(t=><button className="learning-next-row" key={t.id} onClick={()=>p.open('task',t.id)}><span><strong>{t.title}</strong><small>Submission accepted · confirm understanding against the task criteria</small></span><ChevronRight size={16}/></button>)}{queue.revisions.filter(r=>r.state!=='learning_check').slice(0,3).map(r=><button className="learning-next-row" key={r.problemId} onClick={()=>p.open(r.taskId?'task':'problem',r.taskId||r.problemId)}><span><strong>{r.title}</strong><small>{r.reason} · {r.date?date(r.date,{day:'numeric',month:'short'}):'Use a revision slot'} · {r.prompt}</small></span><ChevronRight size={16}/></button>)}{queue.missed.length>0&&<div className="learning-recovery"><p><strong>{queue.missed.length} unfinished tasks</strong> remain on their original dates. Recovery uses suitable buffers and asks for your approval.</p><button className="button secondary" disabled={busy} onClick={()=>{const proposal=s.proposals.filter(x=>x.status==='pending').at(-1);if(proposal)p.reviewProposal(proposal);else p.recoverPlan();}}>Review recovery</button></div>}</section>}
        {queue.missed.length===0&&queue.checks.length===0&&queue.revisions.length===0&&<section className="learning-clear"><h2>Keep what you learn.</h2><p>No learning checks or revision are due today. Save problems to a revision list from your tracker.</p><button className="text-button" onClick={()=>p.navigate('Tracker')}>Open tracker<ChevronRight size={16}/></button></section>}
      </aside>
    </div>
    <div className="dashboard-evidence">
      <section className="day-capacity"><div className="section-header"><h2>Your time</h2><Clock3 size={17}/></div><div className="time-allocation"><strong>{duration(agenda.plannedMinutes)}</strong><span>planned of {duration(agenda.capacityMinutes)} available</span></div><div className="allocation-track"><span style={{width:Math.min(100,agenda.plannedMinutes/Math.max(agenda.capacityMinutes,1)*100)+'%'}}/></div><dl><div><dt>Scheduled work remaining</dt><dd>{duration(agenda.remainingMinutes)}</dd></div><div><dt>Unallocated capacity</dt><dd>{duration(Math.max(0,agenda.capacityMinutes-agenda.plannedMinutes))}</dd></div><div><dt>Recorded focus</dt><dd>{duration(focusMinutes)}</dd></div><div><dt>Observed editor activity</dt><dd>{editing===null?(observed?.captureStatus==='unavailable'?'Capture unavailable':observation.error?'Refresh unavailable':'Checking activity…'):editing===0?'No captured activity':observedTime(editing)}</dd></div></dl><details><summary>How these numbers work</summary><p>Availability uses your study windows, college and connected calendar. Planned time uses approved blocks. Editor activity comes from captured foreground work; it is separate from the focus timer.</p></details></section>
      <div className="dashboard-history">
      <section className="recent-work"><div className="section-header"><h2>Recent activity</h2><span aria-label={observed?'Total observed submissions and commits':'Cached submissions and commits'}>{observed?recognized:'≥ '+recognized}</span></div>{recent.map(a=><button key={a.id} onClick={()=>p.open('attempt-view',a.id)}><PlatformIcon provider={a.provider}/><span><strong>{a.title}</strong><small>{a.verdict}</small></span><ChevronRight size={14}/></button>)}{commits.map(c=><button key={c.id} onClick={()=>p.open('development',c.id)}><GitBranch size={18}/><span><strong>{c.message.split('\n')[0]}</strong><small>{c.repo}</small></span><ChevronRight size={14}/></button>)}{observation.error&&<p className="quiet-note" role="status">{observation.error}</p>}{!recent.length&&!commits.length&&<p className="quiet-note">{observed?'No timestamped activity has been imported for this day. Your imported tracker history is preserved.':'Checking saved activity for this day…'}</p>}{observed&&recognized>recent.length+commits.length&&<p className="quiet-note">Showing the latest {recent.length+commits.length} of {recognized} observed submissions and commits.</p>}</section>
      <details className="dashboard-source-disclosure"><summary>Capture & sync<span>{s.connections.some(c=>['leetcode','codeforces','github'].includes(c.id)&&c.status==='error')?'Needs attention':'Connection details'}</span></summary><section className="source-status"><button className="text-button" onClick={()=>p.navigate('Profile')}>Manage connections<ChevronRight size={14}/></button>{s.connections.filter(c=>['leetcode','codeforces','github'].includes(c.id)).map(c=><button key={c.id} onClick={()=>p.open('profile',c.id)}><PlatformIcon provider={c.id}/><span>{c.label}</span><small className={'source-state '+c.status}>{c.status==='not_connected'?'Not verified':c.status==='partial'?'Partial coverage':c.status==='synced'?'Updated':'Needs attention'}</small></button>)}<p className="quiet-note">Source capture requires a paired extension. A public profile refresh does not capture editor history.</p></section></details>
      </div>
    </div>
    {s.proposals.filter(x=>x.status==='pending').slice(-1).map(proposal=><button className="recovery-notice" key={proposal.id} onClick={()=>p.reviewProposal(proposal)}><span><strong>{proposal.title}</strong><small>{proposal.moves.length} proposed moves · awaiting your decision</small></span><span>Review changes<ChevronRight size={16}/></span></button>)}
  </div>;
});
