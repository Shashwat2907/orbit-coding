'use client';
import {useMemo} from 'react';
import {recentContestPerformance,skillObservations} from '@/lib/domain/performance-review';
import type {Workspace} from '@/lib/domain/types';

export default function PerformanceReview({s,open,busy}:{s:Workspace;open:(kind:string,id:string)=>void;busy:boolean}){
 const contest=useMemo(()=>recentContestPerformance(s),[s]);
 const observations=useMemo(()=>skillObservations(s),[s]);
 const evidence=contest?.point?.evidence;
 if(!contest&&!observations.length)return null;
 return <div className="performance-review">
  {contest&&<section aria-labelledby="recent-contest-review">
   <div className="section-header"><div><h2 id="recent-contest-review">Latest contest</h2><p className="quiet-note">{contest.title} · {contest.date}</p></div>
    <button className="button secondary" disabled={busy} onClick={()=>open('contest-review',contest.id)}>Review contest</button>
   </div>
   {(contest.rank!==null||contest.solved!=null&&contest.total!=null||contest.ratingChange!==undefined||contest.observedProblems!==undefined)&&<ul className="performance-metrics" aria-label="Latest contest results">
    {contest.rank!==null&&<li>Rank #{contest.rank.toLocaleString('en-IN')}</li>}
    {contest.solved!=null&&contest.total!=null&&<li>{contest.solved}/{contest.total} solved</li>}
    {contest.ratingChange!==undefined&&<li>{contest.ratingChange>0?'+':''}{contest.ratingChange} rating</li>}
    {contest.observedProblems!==undefined&&<li>{contest.observedAccepted}/{contest.observedProblems} accepted in recorded contest attempts</li>}
   </ul>}
   {contest.point&&<p className="performance-next">{contest.point.text}{evidence&&<button type="button" className="text-button" disabled={busy} onClick={()=>open(evidence.kind,evidence.id)}>{evidence.label}</button>}</p>}
   {contest.comparison&&<p className="quiet-note">{contest.comparison}</p>}
  </section>}
  {observations.length>0&&<section aria-labelledby="skill-review-heading">
   <h2 id="skill-review-heading">Skill observations</h2>
   <ul className="performance-observations">{observations.map(observation=><li key={observation.kind}>
    <strong>{observation.kind}</strong><p>{observation.text}</p>
    <div className="practice-actions">{observation.evidence.map(item=><button className="text-button" key={item.id} disabled={busy} onClick={()=>open(item.kind,item.id)}>{item.label}</button>)}</div>
   </li>)}</ul>
  </section>}
 </div>;
}
