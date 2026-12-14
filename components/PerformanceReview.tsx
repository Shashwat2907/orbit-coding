'use client';
import {useMemo} from 'react';
import {formatDate} from '@/lib/domain/date-format';
import {learningProfile} from '@/lib/domain/learning-profile';
import {recentContestPerformance} from '@/lib/domain/performance-review';
import {recallLabels} from '@/lib/domain/practice-schedule';
import {zone} from '@/lib/domain/planning';
import type {Workspace} from '@/lib/domain/types';

const evidenceDate=(at:string)=>formatDate(new Date(at),'en-IN',{timeZone:zone,day:'numeric',month:'short',year:'numeric'});

export default function PerformanceReview({s,open,busy,scope}:{s:Workspace;open:(kind:string,id:string)=>void;busy:boolean;scope:'practice'|'contests'}){
 const contest=useMemo(()=>scope==='contests'?recentContestPerformance(s):undefined,[s,scope]);

 if(scope==='practice'){
  const observation=learningProfile(s).observations[0];
  return <section className="review-overview" aria-labelledby="practice-overview-heading">
   <h2 id="practice-overview-heading">Practice snapshot</h2>
   {observation?<div className="review-observation-summary">
    <p>{observation.text}</p>
    <p>{observation.next.exercise}</p>
    <div className="practice-actions"><button type="button" className="button secondary" disabled={busy} onClick={()=>open('problem',observation.next.problemId)}>Revisit {observation.next.title}</button></div>
    <details className="review-evidence-disclosure"><summary>See the evidence</summary>
     <ul className="review-observation-records">{observation.evidence.map(link=>{
      const description=link.kind==='attempt-view'?link.verdict:'Self-reported recall · '+recallLabels[link.outcome];
      const date=evidenceDate(link.at);
      return <li key={link.kind+':'+link.id}>
       <button type="button" className="text-button" aria-label={`${link.title}, ${description}, ${date}`} disabled={busy} onClick={()=>open(link.kind,link.id)}>{link.title}</button>
       <span>{description} · <time dateTime={link.at}>{date}</time></span>
      </li>;
     })}</ul>
     <p className="quiet-note">{observation.limits}</p>
    </details>
   </div>:<p className="quiet-note">A practice suggestion will appear when there are comparable records across different problems and days.</p>}
  </section>;
 }

 if(!contest)return <section className="review-overview"><h2>Contest snapshot</h2><p className="quiet-note">Your latest reported contest result will appear here.</p></section>;
 const metrics=[
  ...(contest.rank!==null?[{label:'Rank',value:'#'+contest.rank.toLocaleString('en-IN')}]:[]),
  ...(contest.solved!=null&&contest.total!=null?[{label:'Solved',value:contest.solved+'/'+contest.total}]:[]),
  ...(contest.ratingChange!==undefined?[{label:'Rating change',value:(contest.ratingChange>0?'+':'')+contest.ratingChange}]:[]),
  ...(contest.observedProblems!==undefined?[{label:'Accepted among recorded problems',value:contest.observedAccepted+'/'+contest.observedProblems}]:[]),
 ];
 const evidence=contest.point?.evidence;
 return <section className="review-overview" aria-labelledby="contest-overview-heading">
  <div className="section-header"><div><h2 id="contest-overview-heading">{contest.title}</h2><p className="quiet-note">{contest.platform==='leetcode'?'LeetCode':'Codeforces'} · {contest.date}</p></div>
   <button className="button secondary" disabled={busy} onClick={()=>open('contest-review',contest.id)}>Contest details</button>
  </div>
  {metrics.length>0&&<dl className="review-snapshot-metrics">{metrics.map(metric=><div key={metric.label}><dt>{metric.label}</dt><dd>{metric.value}</dd></div>)}</dl>}
  {(contest.point||contest.comparison)&&<details className="review-evidence-disclosure"><summary>See the evidence</summary>
   {contest.point&&<p>{contest.point.text}</p>}
   {evidence&&<button className="text-button" disabled={busy} onClick={()=>open(evidence.kind,evidence.id)}>{evidence.label}</button>}
   {contest.comparison&&<p className="quiet-note">{contest.comparison}</p>}
  </details>}
 </section>;
}
