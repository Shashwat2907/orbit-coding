'use client';
import {useEffect,useLayoutEffect,useState,useRef} from 'react';
import {ArrowUpRight} from 'lucide-react';
import type {Workspace} from '@/lib/domain/types';
import {today,addDays} from '@/lib/domain/planning';
import {activityMetrics,type ProfileRecent} from '@/lib/domain/profile';
import {profileActivityVersion} from '@/lib/client/profile-activity';
import PlatformFilter from './PlatformFilter';
import ProfileSolves from './ProfileSolves';
import ProfileContests from './ProfileContests';
type Data={platformSolves:Record<string,number>;activity:Record<string,number>;submissions:number;solved:number;observedAcceptance:number|null;recent:ProfileRecent[];coverage:string};
export default function ProfileActivity({s,open}:{s:Workspace;open:(kind:string,id:string)=>void}){
 const [provider,setProvider]=useState('all'),[cache,setCache]=useState<Record<string,Data>>({}),[settled,setSettled]=useState<{scope:string;error:string}|null>(null),[retry,setRetry]=useState(0),[day,setDay]=useState(today());
 const calendar=useRef<HTMLDivElement>(null),scrollPosition=useRef<number|null>(null),data=cache[provider]||null;
 const version=profileActivityVersion(s),scope=JSON.stringify([provider,version,retry,today()]),committedScope=useRef(scope);
 const loading=settled?.scope!==scope,error=settled?.scope===scope?settled.error:'';
 useLayoutEffect(()=>{committedScope.current=scope;},[scope]);
 useEffect(()=>{if(calendar.current)calendar.current.scrollLeft=scrollPosition.current??calendar.current.scrollWidth;},[data]);
 useEffect(()=>{
  const controller=new AbortController();let active=true;
  const current=()=>active&&!controller.signal.aborted&&committedScope.current===scope;
  const timeout=setTimeout(()=>{if(current()){setSettled({scope,error:'Activity is taking too long to load. Try again.'});controller.abort();}},15000);
  fetch('/api/profile?provider='+provider,{signal:controller.signal}).then(async response=>{
   const result=await response.json() as Data&{error?:string};
   if(!current())return;
   if(!response.ok)throw new Error('Activity could not load. Try again.');
   setCache(previous=>({...previous,[provider]:result}));setSettled({scope,error:''});
  }).catch(()=>{if(current())setSettled({scope,error:'Activity could not load. Try again.'});}).finally(()=>clearTimeout(timeout));
  return()=>{active=false;clearTimeout(timeout);controller.abort();};
 },[provider,scope]);
 const days=Array.from({length:364},(_,i)=>addDays(today(),i-363)),metrics=activityMetrics(data?.activity||{},days);
 return <><ProfileSolves s={s} observed={data?.platformSolves}/><ProfileContests s={s} open={open}/><section className="profile-activity" aria-label="Your coding activity" aria-busy={loading}><div className="section-header"><h2>Your year in code.</h2><div className="profile-activity-controls"><PlatformFilter value={provider} onChange={value=>{if(value!==provider){setProvider(value);setRetry(x=>x+1);}}} label="Activity platform"/><button type="button" className="button secondary profile-activity-refresh" disabled={loading} onClick={()=>setRetry(x=>x+1)}>{error?'Retry activity':'Refresh activity'}</button></div></div>{error&&<p className="profile-activity-error" role="alert">{error}{data&&' Previously loaded activity is still shown.'}</p>}{loading&&data&&<p className="profile-activity-status" role="status">Updating activity…</p>}{!data?(loading?<div className="activity-loading" role="status"><span>Loading your activity…</span><div className="heatmap-placeholder" aria-hidden="true"/></div>:null):<div><div className="profile-summary"><div><strong>{metrics.submissions}</strong><span>recorded submissions this year</span></div><div><strong>{metrics.activeDays}</strong><span>active days this year</span></div><div><strong>{metrics.longestStreak}<small> days</small></strong><span>longest observed streak</span></div></div><div className="heatmap-scroll" ref={calendar} onScroll={e=>{scrollPosition.current=e.currentTarget.scrollLeft;}}><div className="heatmap-months" aria-hidden="true">{days.filter((_,i)=>i%7===0).map((d,i)=><span key={d}>{i===0||d.slice(5,7)!==days[(i-1)*7].slice(5,7)?new Date(d+'T12:00:00Z').toLocaleDateString('en-IN',{month:'short'}):''}</span>)}</div><div className="activity-heatmap" aria-label="Submission activity, last 52 weeks">{days.map(d=>{const n=data.activity[d]||0;return <button key={d} title={`${d}: ${n} submissions`} aria-label={`${d}: ${n} submissions`} aria-pressed={day===d} tabIndex={day===d?0:-1} onKeyDown={e=>{const delta=({ArrowRight:7,ArrowLeft:-7,ArrowDown:1,ArrowUp:-1} as Record<string,number>)[e.key];if(delta!==undefined){e.preventDefault();const target=days[Math.max(0,Math.min(days.length-1,days.indexOf(d)+delta))];setDay(target);const cells=e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('button');cells?.[days.indexOf(target)]?.focus();}}} data-level={n===0?0:n<3?1:n<6?2:3} onFocus={()=>setDay(d)} onClick={()=>setDay(d)}/>;})}</div></div><div className="heatmap-caption"><span aria-live="polite">{day} · {data.activity[day]||0} recorded submissions</span><span>Less <i data-level="0"/><i data-level="1"/><i data-level="2"/><i data-level="3"/> More</span></div><details className="profile-coverage"><summary>Data coverage{loading?' · refreshing':''}</summary><p className="quiet-note">{data.coverage}</p></details><div className="profile-recent"><h3>Recent work</h3>{data.recent.map(a=><button key={a.id} onClick={()=>open('attempt-view',a.id)}><span><strong>{a.title}</strong><small>{a.provider} · {new Date(a.timestamp).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'})}</small></span><span>{a.verdict}</span><ArrowUpRight size={16}/></button>)}{!data.recent.length&&<p className="quiet-note">{provider==='leetcode'?'LeetCode calendar totals are available, but no recent attempt records have been returned or captured. Detailed history needs extension capture.':'No captured attempt records for this filter yet. Connection health is below.'}</p>}</div></div>}</section></>;
}
