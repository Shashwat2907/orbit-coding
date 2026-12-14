'use client';
import {useState} from 'react';
import {ArrowUpRight,CalendarDays,Code2,RefreshCw,Settings2} from 'lucide-react';
import {newestSubmissionTime,providerProfile,submissionCheckFor,type CodingPlatform} from '@/lib/domain/profile';
import {providerProfileUrl} from '@/lib/domain/provider-handle';
import type {Connection,SubmissionCheck,Workspace} from '@/lib/domain/types';
import PlatformIcon from './PlatformIcon';
import {OrbyMark} from './Orby';
import {useGeminiSession} from '@/lib/client/gemini-session';

const dateFormat=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
function CheckTime({value}:{value:string}){
 const date=new Date(value);
 return Number.isFinite(date.getTime())?<time dateTime={value}>{dateFormat.format(date)}</time>:<>Unavailable</>;
}

function checkResult(check:SubmissionCheck|undefined,linked:boolean){
 if(!linked)return 'Link an account to check submissions.';
 if(!check)return 'No submission check recorded yet.';
 if(check.outcome==='failed')return 'Recent submissions could not be checked. Saved attempts are retained.';
 const returned=check.returned;
 const recent=returned===undefined?'The provider returned recent submissions.':`The provider returned ${returned} recent ${returned===1?'submission':'submissions'}.`;
 if(check.headIncomplete)return recent+' Orbit could not save the full response.';
 return recent;
}

function SubmissionStatus({provider,handle,check,pending,requestFailed}:{provider:CodingPlatform;handle?:string;check?:SubmissionCheck;pending:boolean;requestFailed:boolean}){
 const older=check?.history==='interrupted'?'Older history was interrupted. Refresh to retry.':
  check?.history==='traversed'?'Orbit has traversed the history Codeforces returned.':
  check?.history==='walking'?'Orbit is still checking older history.':undefined;
 const showPrior=check?.outcome==='failed'||check?.headIncomplete;
 return <div className="submission-status">
  <h3>Submission check</h3>
  <div role="status" aria-atomic="true">
   {pending&&<p>Checking submissions…</p>}
   {requestFailed&&<p>Could not confirm this refresh. Showing the latest recorded result.</p>}
   <p>{checkResult(check,!!handle)}{check&&<> Checked <CheckTime value={check.checkedAt}/>.</>}</p>
   {older&&<p>{older}</p>}
  </div>
  {handle&&<>
   <dl className="submission-times">
    {showPrior&&check?.lastHeadSuccessAt&&<div><dt>Last successful recent check</dt><dd><CheckTime value={check.lastHeadSuccessAt}/></dd></div>}
    <div><dt>Newest submission saved through these checks</dt><dd>{check?.latestSavedSubmissionAt?<CheckTime value={check.latestSavedSubmissionAt}/>:'None recorded yet'}</dd></div>
   </dl>
   {provider==='leetcode'?
    <p>Checks up to 20 recent accepted submissions. For other records, open your <a href="https://leetcode.com/submissions/" target="_blank" rel="noreferrer">signed-in LeetCode submissions</a>.</p>:
    <p>Checks up to 100 recent public submissions. A full refresh can also check one older page.</p>}
  </>}
 </div>;
}

function profileUpdatedAt(connection:Connection,provider:CodingPlatform|undefined,handle:string|undefined){
 if(!provider)return connection.lastSync;
 if(!handle||(connection.submissionCheck&&!submissionCheckFor(connection,handle)))return;
 if(provider==='codeforces')return connection.profileUpdatedAt;
 return Object.values(providerProfile(connection).leetcodeObserved??{}).reduce<string|undefined>(
  (latest,section)=>newestSubmissionTime(latest,section?.at),undefined,
 );
}

export default function ProfileSources({connections,handles,busy,configure,refresh}:{
 connections:Workspace['connections'];handles:NonNullable<Workspace['identity']>['handles']|undefined;busy:boolean;
 configure:(id:string)=>void;refresh:(id:string)=>Promise<Workspace|null>;
}){
 const hasSessionKey=useGeminiSession();
 const [pending,setPending]=useState<CodingPlatform>();
 const [failed,setFailed]=useState<CodingPlatform>();
 async function refreshSubmissions(provider:CodingPlatform){
  if(busy||pending)return;
  setPending(provider);
  setFailed(undefined);
  try{if(!await refresh(provider))setFailed(provider);}
  finally{setPending(undefined);}
 }
 return <>
  <div className="section-header"><h2>Sources &amp; connection health</h2></div>
  <div className="connection-list">
   {connections.filter(c=>c.id!=='github').map(c=>{
    const provider=c.id==='leetcode'||c.id==='codeforces'?c.id:undefined;
    const handle=provider?handles?.[provider]:undefined;
    const url=provider&&providerProfileUrl(provider,handle);
    const title=c.id==='gemini'?'Orby intelligence':c.label;
    const status=c.id==='gemini'?(hasSessionKey?'synced':'not_connected'):provider&&!handle?'not_connected':c.status;
    const updatedAt=profileUpdatedAt(c,provider,handle);
    const check=submissionCheckFor(c,handle);
    const profile=providerProfile(c);
    const profileAvailable=!provider||!!handle&&(!c.submissionCheck||!!check);
    return <section className={'connection-card'+(provider?' submission-source':'')} key={c.id}>
     <div className="connection-icon">
      {provider?<PlatformIcon provider={provider} size={25}/>:c.id==='icloud'?<CalendarDays size={25}/>:c.id==='gemini'?<OrbyMark/>:<Code2 size={25}/>}
     </div>
     <div className="connection-copy">
      <div className="connection-title"><h2>{title}</h2><span className={'connection-status '+status}><i/>{c.id==='gemini'?(hasSessionKey?'Key active for this session':'No session key'):status==='partial'?'Partial coverage':status.replace(/_/g,' ').replace(/^./,char=>char.toUpperCase())}</span></div>
      {provider&&<SubmissionStatus provider={provider} handle={handle} check={check} pending={pending===provider} requestFailed={failed===provider}/>}
      {c.id==='gemini'?<p>Use your own Gemini key for on-demand coaching. Tracking and revision work without a key.</p>:profileAvailable&&!check&&<p>{c.message}</p>}
      {provider&&check&&<>
       <p>{provider==='codeforces'?'Source code requires authenticated Codeforces API access or the extension. Replay and active time require the extension.':'Use the extension to capture source and replay. Unranked contest entries are shown separately.'}</p>
       {[profile.profileError,profile.contestError,profile.calendarError].filter(Boolean).map(message=><p key={message}>{message}</p>)}
      </>}
      {c.id!=='gemini'&&c.stats&&profileAvailable&&<div className="provider-stats">{Object.entries(c.stats).map(([label,value])=><span key={label}><strong>{String(value)}</strong>{label==='contests'&&c.id==='leetcode'?'reported entries':label}</span>)}</div>}
      {c.id!=='gemini'&&updatedAt&&(provider?<small className="submission-source-update">Last profile update <CheckTime value={updatedAt}/></small>:
       <small>Last successful refresh: {new Date(updatedAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})}</small>)}
     </div>
     <div className="connection-actions">
      <button type="button" className={provider&&!handle?'button secondary':'icon-button'} aria-label={'Configure '+title} onClick={()=>configure(c.id)}>
       <Settings2 size={18}/>{provider&&!handle&&'Configure'}
      </button>
      {provider&&handle&&<button type="button" className="button secondary" aria-label={'Refresh '+title} aria-disabled={busy||!!pending} onClick={()=>void refreshSubmissions(provider)}><RefreshCw size={15}/>Refresh</button>}
      {!provider&&c.id!=='gemini'&&<button type="button" className="button secondary" disabled={busy} onClick={()=>void refresh(c.id)}><RefreshCw size={15}/>Refresh</button>}
      {url&&<a className="icon-button" aria-label={'Open '+title+' profile'} target="_blank" rel="noreferrer" href={url}><ArrowUpRight size={17}/></a>}
     </div>
    </section>;
   })}
  </div>
 </>;
}
