'use client';
import OrbitSelect from './OrbitSelect';
import {useCallback,useEffect,useMemo,useState,useRef} from 'react';
import {Code2,Play,Pause} from 'lucide-react';
import {replayCoverage} from '@/shared/replay.mjs';

type ReplayEvent={sequence:number;occurredAt:string;kind:string;payload:{code?:string;prefix?:number;remove?:number;insert?:string;baseSequence?:number}};
type Data={periods:{id:string;startedAt:string;lastAt:string;events:number;sourceEvents:number}[];episodeId?:string;events:ReplayEvent[];next:number|null};
type Props={url:string;initialEpisodeId?:string;through?:string};
const time=(s:string)=>new Date(s).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});
export default function ProblemReplay({url,initialEpisodeId,through}:Props){
 const [data,setData]=useState<Data|null>(null),[episode,setEpisode]=useState(initialEpisodeId||''),[cursor,setCursor]=useState(0),[playing,setPlaying]=useState(false),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 const requestVersion=useRef(0),nextPage=useRef<number|null>(null),retryAppend=useRef(false);
 const [requests]=useState(()=>new Set<AbortController>());
 const cutoff=episode===initialEpisodeId?through:undefined;
 const get=useCallback(async(append=false)=>{
  const request=++requestVersion.current;retryAppend.current=append;
  for(const pending of requests)pending.abort();requests.clear();
  const controller=new AbortController();requests.add(controller);
  try{
   const params=new URLSearchParams({problem:url});
   if(episode)params.set('episode',episode);
   if(cutoff)params.set('through',cutoff);
   if(append&&nextPage.current!==null)params.set('from',String(nextPage.current));
   const response=await fetch('/api/editor?'+params,{signal:controller.signal}),result=await response.json() as Data&{error?:string};
   if(request!==requestVersion.current||controller.signal.aborted)return;
   if(!response.ok)throw new Error(result.error||'Replay could not load.');
   nextPage.current=result.next;
   setData(old=>append&&old?{...result,events:[...old.events,...result.events]}:result);
  }catch(e){if(request!==requestVersion.current||controller.signal.aborted)return;setError(e instanceof Error?e.message:'Replay unavailable.');}
  finally{requests.delete(controller);if(request===requestVersion.current&&!controller.signal.aborted)setLoading(false);}
 },[url,episode,cutoff,requests]);
 useEffect(()=>{
  void get();
  return()=>{for(const pending of requests)pending.abort();requests.clear();};
 },[get,requests]);
 const coverage=useMemo(()=>replayCoverage(data?.events||[]),[data?.events]);
 const frames=coverage.frames as (ReplayEvent&{code:string|null;gap:boolean})[],frame=frames[cursor];
 useEffect(()=>{
  if(!playing)return;
  const timer=setTimeout(()=>{const next=Math.min(cursor+1,frames.length-1);setCursor(next);if(next>=frames.length-1)setPlaying(false);},250);
  return()=>clearTimeout(timer);
 },[playing,cursor,frames.length]);
 if(error)return <div className="journal-empty" role="alert"><h3>Replay could not load.</h3><p>{error}</p><button className="button secondary" onClick={()=>{setLoading(true);setError('');void get(retryAppend.current);}}>Retry</button></div>;
 if(!data)return <p role="status">Loading captured editor activity…</p>;
 if(!data.periods.length)return <div className="journal-empty"><Code2 size={30}/><h3>No editing recording is available.</h3><p>In Orbit’s extension, open Capture settings and enable editor replay before working. Active timing and submitted source are saved separately.</p><p className="quiet-note">Detailed edits stay for 90 days. Past submissions cannot reconstruct unrecorded editing.</p></div>;
 const chosen=episode||data.episodeId||'',linked=Boolean(initialEpisodeId&&chosen===initialEpisodeId);
 const knownPeriod=data.periods.some(p=>p.id===chosen);
 return <div className="problem-replay">
  <div className="replay-toolbar"><label>Editing period<OrbitSelect aria-label="Editing period" value={chosen} disabled={loading} onChange={e=>{setLoading(true);setError('');setCursor(0);setPlaying(false);setData(null);nextPage.current=null;setEpisode(e.target.value);}}>
   {!knownPeriod&&chosen&&<option value={chosen} disabled>Submission’s recording unavailable</option>}
   {data.periods.map(p=><option key={p.id} value={p.id}>{p.id===initialEpisodeId?'This submission · ':''}{time(p.startedAt)} · {p.sourceEvents} source events / {p.events} activity events</option>)}
  </OrbitSelect></label><span className="quiet-note">90-day replay retention</span></div>
  <p className="quiet-note" role="status">{linked?`Linked to the selected submission${through?' · recorded work through '+time(through):''}.`:initialEpisodeId?'You’re viewing another recording for this problem.':through?'No editing period is linked to this submission. These are other recordings for the problem.':'Recorded work for this problem.'}</p>
  {coverage.timingOnly?<div className="journal-empty"><Code2 size={28}/><h3>Timing was captured. Editor replay was not.</h3><p>This period contains activity samples without code snapshots or edits. Enable editor replay in the extension’s Capture settings for future work. Your submitted source remains in Attempts.</p></div>:frame?<>
   {coverage.sourceStates===1&&<p className="quiet-note" role="status">Only one readable code snapshot was captured. There are no recorded code changes to play in this loaded period.{data.next!==null?' Load the remaining events to check for more snapshots.':''}</p>}
   <div className="replay-controls"><button className="icon-button" disabled={!coverage.canPlay||loading} aria-label={playing?'Pause replay':coverage.canPlay?'Play replay at four events per second':'No recorded changes to play'} onClick={()=>{if(cursor===frames.length-1)setCursor(0);setPlaying(!playing);}}>{playing?<Pause size={18}/>:<Play size={18}/>}</button><label><span className="sr-only">Replay event</span><input type="range" min="0" max={Math.max(0,frames.length-1)} value={cursor} disabled={loading} onChange={e=>{setPlaying(false);setCursor(Number(e.target.value));}}/></label><span>{cursor+1}/{frames.length}</span></div>
   <div className="replay-caption"><time>{time(frame.occurredAt)}</time><span>{frame.kind.replace(/_/g,' ')} · {coverage.sourceStates} readable source states · playback 4 events/s</span></div>
   {frame.gap||frame.code===null?<div className="alert"><p>A full source checkpoint is missing here. Replay resumes at the next complete checkpoint.</p></div>:<pre className="journal-code" tabIndex={0} aria-label="Editor state at selected event"><code>{frame.code||'// The editor was empty at this checkpoint.'}</code></pre>}
   <p className="quiet-note">Recorded editor states, not a screen recording. Scrub to inspect a state. Playback compresses captured events; it does not invent typing between them. The submitted snapshot in Attempts is the final source.</p>
  </>:<div className="journal-empty"><h3>This recording has no retained events for the selected submission.</h3><p>It may have expired or been removed. Other recordings remain selectable; unrecorded work cannot be reconstructed.</p></div>}
  {data.next!==null&&<button className="button secondary" disabled={loading} onClick={()=>{setPlaying(false);setLoading(true);void get(true);}}>{loading?'Loading…':'Load the rest of this period'}</button>}
 </div>;
}
