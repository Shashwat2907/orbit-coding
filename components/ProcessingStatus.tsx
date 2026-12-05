'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {ProcessingStatus as Status} from '@/lib/domain/processing-status';
import type {DatabaseUsage} from '@/lib/domain/database-usage';

const date=(value?:string)=>value?new Date(value).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit'})+' IST':'Not recorded';

export function ProcessingStatusView({data,loading,error,refresh,usage,usageError}:{data:Status|null;loading:boolean;error:string;refresh:()=>void;usage?:DatabaseUsage|null;usageError?:string}) {
  return <section className="processing-status" aria-label="Background processing" aria-busy={loading}>
    <div className="processing-heading"><div><h2>Background processing</h2><p className="quiet-note">Saved captures, editorials and queued updates.</p></div><button className="button secondary" disabled={loading} onClick={refresh}>Refresh status</button></div>
    {error&&<p role="alert" className="command-error">{error}{data?' The saved status below may be out of date.':''}</p>}
    {!data?<p role="status">{loading?'Checking saved processing status…':'Status is unavailable. Refresh to try again.'}</p>:!data.supported?<p className="quiet-note">Background status is available in the independent Orbit app.</p>:<>
      <div className="processing-summary" data-state={data.state}><strong>{data.title}</strong><p>{data.message}</p></div>
      <dl className="processing-times"><div><dt>Last completed worker pass</dt><dd><time dateTime={data.lastSuccessAt}>{date(data.lastSuccessAt)}</time></dd></div><div><dt>Next eligible worker check</dt><dd><time dateTime={data.nextRun}>{date(data.nextRun)}</time></dd></div></dl>
      <div className="processing-queue"><h3>{data.pending?`${data.pending} saved updates pending`:'No saved updates pending'}</h3>
        {data.queue.map(group=><div className="processing-queue-row" key={group.kind}><strong>{group.label}</strong><p>{[
          group.ready?`${group.ready} ready to process`:null,group.scheduled?`${group.scheduled} scheduled for later`:null,
          group.inProgress?`${group.inProgress} awaiting a response`:null,group.needsSetup?`${group.needsSetup} need connection setup`:null,
          group.attention?`${group.attention} need review`:null,
        ].filter(Boolean).join(' · ')}</p>{group.nextAt&&<small>Next saved retry: {date(group.nextAt)}</small>}</div>)}
      </div>
      <details className="processing-details"><summary>What this status can tell you</summary><p>A completed pass does not mean every update succeeded. Quota waits, missing connections and retry limits can leave work pending. Awaiting a response means a saved request reservation has not expired; it does not prove the provider is still working.</p><p>This shows records already received by the backend. Captures still waiting inside your browser extension are not included. Check its popup for unsent events.</p>{data.schedule==='daily'&&<p>The hosted fallback runs once a day, usually between 7:30 and 8:30 am IST. Your computer can be off. The paired extension also requests processing after captures and during normal browser use. Each pass handles at most one due AI job, so a completed pass can leave a queue.</p>}<p>This is a saved observation, not a continuous connection check. A check is marked late after {data.graceSeconds} seconds beyond its saved schedule. Daily hosting checks do not provide minute-precise reminders.</p>{data.leaseExpiresAt&&<p>The active sync reservation expires at {date(data.leaseExpiresAt)} unless renewed. Orbit does not interrupt or take over that reservation.</p>}{data.failures>0&&<p>Consecutive failed worker passes: {data.failures}.</p>}<p>Checked at {date(data.checkedAt)}. Refreshing this panel checks saved status and flushes pending usage counters; it does not start an AI request or retry a job.</p></details>
    </>}
    <DatabaseUsageView usage={usage} error={usageError}/>
  </section>;
}

export function DatabaseUsageView({usage,error}:{usage?:DatabaseUsage|null;error?:string}){
  if(!usage&&!error)return null;
  const mb=(n:number)=>new Intl.NumberFormat('en-IN',{maximumFractionDigits:1}).format(n/(n>=1_000_000_000?1_000_000_000:n>=1_000_000?1_000_000:n>=1000?1000:1))+(n>=1_000_000_000?' GB':n>=1_000_000?' MB':n>=1000?' KB':' B');
  return <div className="processing-summary" aria-label="Database usage">
    <h3>Database usage</h3>{error&&<p role="alert">{error}</p>}
    {usage&&<><strong>{usage.title}</strong><p role={['warning','paused','unavailable'].includes(usage.state)?'status':undefined}>{usage.message}</p>
      {usage.enabled&&<dl className="processing-times"><div><dt>Estimated result payload · {usage.period.slice(0,7)} UTC</dt><dd>{usage.state==='unavailable'?'Unavailable':mb(usage.estimatedBytes)}</dd></div><div><dt>App monthly budget</dt><dd>{mb(usage.budgetBytes)}</dd></div><div><dt>Warn / pause optional work</dt><dd>{mb(usage.warningBytes)} / {mb(usage.pauseBytes)}</dd></div></dl>}
      <details className="processing-details"><summary>What is measured</summary><p>This is Orbit’s estimate of returned JSON in owned learning-database transactions, not your hosting provider’s bill. Persisted counters survive restarts and retries. Auth traffic, protocol overhead, other applications and accounting queries are excluded. Source files can be larger in JSON than on the wire.</p><p>Small updates are batched for up to a minute or 256 KB per running process. A shutdown before flushing can lose that small tail. A UTC calendar month may differ from your provider’s billing cycle. Compare the provider’s own usage before relying on free-plan headroom.</p>{usage.measuredSince&&<p>Recording since {date(usage.measuredSince)}. This does not reconstruct earlier usage.</p>}<p>At the app safety threshold, automatic enrichment and analysis wait. Interactive work and capture delivery remain available and can still use allowance. This is not an unlimited-service guarantee.</p></details>
    </>}
  </div>;
}

export default function ProcessingStatus() {
  const [data,setData]=useState<Status|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const [usage,setUsage]=useState<DatabaseUsage|null>(null),[usageError,setUsageError]=useState('');
  const active=useRef<AbortController|null>(null),mounted=useRef(false);
  const readStatus=useCallback(async()=>{
    if(active.current)return;
    const controller=new AbortController();active.current=controller;
    const timeout=setTimeout(()=>controller.abort(),15000);
    try {
      const [response,usageResponse]=await Promise.all([fetch('/api/processing',{signal:controller.signal,cache:'no-store'}),fetch('/api/usage',{signal:controller.signal,cache:'no-store'}).catch(()=>null)]);
      if(!response.ok)throw new Error(response.status===401?'Sign in again to read your processing status.':'Processing status could not load. Your saved work is unchanged.');
      const result=await response.json() as Status;
      const usageResult=usageResponse?.ok?await usageResponse.json() as DatabaseUsage:null;
      if(mounted.current&&active.current===controller){setData(result);setError('');setUsage(usageResult);setUsageError(usageResult?'':'Database usage could not load. It is not reported as zero.');}
    }catch(cause){if(mounted.current&&active.current===controller)setError(controller.signal.aborted?'The status check timed out. Your saved work is unchanged.':cause instanceof Error?cause.message:'Processing status is unavailable.');}
    finally{clearTimeout(timeout);if(active.current===controller){active.current=null;if(mounted.current)setLoading(false);}}
  },[]);
  const refresh=useCallback(()=>{if(active.current)return;setLoading(true);setError('');void readStatus();},[readStatus]);
  useEffect(()=>{
    mounted.current=true;
    const initial=setTimeout(()=>void readStatus(),0);
    const poll=()=>{if(!document.hidden)refresh();};
    const timer=setInterval(poll,30000);document.addEventListener('visibilitychange',poll);
    return()=>{mounted.current=false;clearTimeout(initial);clearInterval(timer);document.removeEventListener('visibilitychange',poll);active.current?.abort();active.current=null;};
  },[refresh,readStatus]);
  return <ProcessingStatusView data={data} loading={loading} error={error} refresh={refresh} usage={usage} usageError={usageError}/>;
}
