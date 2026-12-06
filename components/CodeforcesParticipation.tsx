'use client';
import {useState} from 'react';
import {ArrowUpRight} from 'lucide-react';
import {participationLabels,type ParticipationHistory} from '@/lib/domain/codeforces-participation';
import OrbitSelect from './OrbitSelect';

export default function CodeforcesParticipation({history,coverage,error,openReview}:{openReview?:(id:string)=>void;history?:ParticipationHistory;coverage?:string;error?:string}){
 const [kind,setKind]=useState('all'),[venue,setVenue]=useState('all'),[limit,setLimit]=useState(6);
 const groups=history?.groups||[],found=groups.filter(g=>(kind==='all'||g.type===kind)&&(venue==='all'||g.venue===venue));
 const count=(type:string)=>new Set(groups.filter(g=>g.type===type&&!g.ghost).map(g=>g.contestId)).size;
 return <section className="cf-participation" aria-labelledby="cf-participation-heading">
  <div className="section-header"><div><h3 id="cf-participation-heading">Codeforces participation</h3><p className="quiet-note">Observed submissions, separate from rated results. Gym is a venue and can include virtual or practice work.</p></div></div>
  {history&&<div className="cf-participation-counts">{(['CONTESTANT','VIRTUAL','PRACTICE'] as const).map(type=><div key={type}><strong>{count(type)}</strong><span>{participationLabels[type]} contests with submissions</span></div>)}<div><strong>{new Set(groups.filter(g=>g.venue==='gym'&&!g.ghost).map(g=>g.contestId)).size}</strong><span>Gym contests · overlaps the types</span></div></div>}
  <div className="cf-participation-filters"><label>Participation<OrbitSelect aria-label="Codeforces participation type" value={kind} onChange={e=>{setKind(e.target.value);setLimit(6);}}><option value="all">All participation</option>{Object.entries(participationLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</OrbitSelect></label><label>Venue<OrbitSelect aria-label="Codeforces venue" value={venue} onChange={e=>{setVenue(e.target.value);setLimit(6);}}><option value="all">Rounds & Gym</option><option value="round">Rounds</option><option value="gym">Gym / mashups</option></OrbitSelect></label></div>
  {!history?<p className="quiet-note" role="status">Participation types have not been fetched yet. They will arrive with the next Codeforces refresh; old attempts are not assumed to be official.</p>:<>
   <p className="quiet-note">{history.classifiedSubmissions} classified submissions · {history.unclassifiedSubmissions} unclassified. {coverage||'Only retained submissions are represented; attendance without a submission is not inferred.'}</p>
   {error&&<p className="quiet-note" role="status">{error}</p>}
   <div className="cf-participation-list">{found.slice(0,limit).map(g=><article key={g.id}><div><a href={g.url} target="_blank" rel="noreferrer">{g.venue==='gym'?'Gym / mashup':'Codeforces contest'} #{g.contestId}<ArrowUpRight size={13}/></a><small>{participationLabels[g.type]}{g.ghost?' · Ghost party (external participation)':''}{g.type==='VIRTUAL'?(g.startTimeSeconds?' · Started '+new Date(g.startTimeSeconds*1000).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):' · Session start unavailable; sessions may be combined'):''}</small><small>Latest submission · {new Date(g.lastAt).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})}</small>{openReview&&!g.ghost&&(g.type==='CONTESTANT'||g.type==='VIRTUAL'&&g.startTimeSeconds)&&<button className="text-button contest-review-link" onClick={()=>openReview(g.type==='CONTESTANT'?'codeforces:'+g.contestId:'codeforces:'+g.contestId+':VIRTUAL:'+g.startTimeSeconds)}>Review contest</button>}</div><p><strong>{g.solved}</strong> accepted problems<small>{g.submissions} submissions · rank not fetched</small></p></article>)}</div>
   {!found.length&&<p className="quiet-note" role="status">No captured submissions match these filters. This does not establish that you never attended a contest.</p>}
   {found.length>limit&&<button className="text-button" onClick={()=>setLimit(n=>n+20)}>Show more activity ({found.length-limit} remaining)</button>}
   <p className="quiet-note">Accepted problems are counted once per activity group. Different groups may include the same problem; these counts are not added to your profile solves. Refreshed {new Date(history.asOf).toLocaleString('en-IN')}.</p>
  </>}
 </section>;
}
