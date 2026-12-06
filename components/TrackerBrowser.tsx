'use client';
import OrbitSelect from './OrbitSelect';
import {useEffect,useRef,useState} from 'react';
import {ChevronRight,Search,SlidersHorizontal,RefreshCw,Bookmark,X} from 'lucide-react';
import type {Attempt,Problem,Workspace,RevisionList} from '@/lib/domain/types';
import {problemTopics,platformProblem} from '@/lib/domain/problem-metadata';
import {listMembership} from '@/lib/domain/revision-lists';
import PlatformIcon from './PlatformIcon';
import {personalDifficulty} from '@/lib/domain/personal-difficulty';
type Row=Problem&{latest?:Attempt;latestSolve?:Attempt;attemptCount:number};
type Data={kind:'problems'|'attempts';records:(Row|Attempt&{problemId?:string})[];total:number;next:number|null;companies:string[];difficulties:string[];topics:string[];metadataPending:number};
const statusOptions=[['all','Everything'],['solved','Solved'],['revision','Revision'],['unsolved','Unaccepted']] as const;
const date=(at:string)=>new Date(at).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kolkata'});
export default function TrackerBrowser({kind,revision,open,mutate,busy,lists=[],bookmark}:{lists?:RevisionList[];bookmark?:(id:string)=>void;kind:'problems'|'attempts';revision:number;open:(kind:string,id:string)=>void;busy:boolean;mutate:(path:string,payload:Record<string,unknown>,method?:string)=>Promise<Workspace|null>}){
 const [query,setQuery]=useState(''),[platform,setPlatform]=useState('all'),[status,setStatus]=useState('all'),[company,setCompany]=useState(''),[topic,setTopic]=useState(''),[difficulty,setDifficulty]=useState(''),[sort,setSort]=useState('recent'),[result,setResult]=useState<{key:string;value:Data}|null>(null),[page,setPage]=useState({key:'',offset:0}),[request,setRequest]=useState({key:'',loading:true,error:''}),[retry,setRetry]=useState(0);
 const pageKey=JSON.stringify([kind,query,platform,status,company,topic,difficulty,sort]),offset=page.key===pageKey?page.offset:0;
 const requestKey=JSON.stringify([pageKey,offset]),data=result?.key===requestKey?result.value:null,facets=result?.value;
 const loading=request.key!==requestKey||request.loading,error=request.key===requestKey?request.error:'';
 const filterCount=[platform!=='all',Boolean(topic),Boolean(difficulty),Boolean(company)].filter(Boolean).length;
 const filterTrigger=useRef<HTMLElement>(null);
 const activeFilters=[
  {key:'status',label:'Status',value:status==='all'?'':statusOptions.find(([id])=>id===status)?.[1],reset:()=>setStatus('all')},
  {key:'platform',label:'Platform',value:platform==='leetcode'?'LeetCode':platform==='codeforces'?'Codeforces':'',reset:()=>setPlatform('all')},
  {key:'topic',label:'Topic',value:topic,reset:()=>setTopic('')},
  {key:'difficulty',label:'Your difficulty',value:difficulty,reset:()=>setDifficulty('')},
  {key:'company',label:'Company',value:company,reset:()=>setCompany('')},
 ].filter(filter=>filter.value);
 function resetFilters(filters:typeof activeFilters){
  setPage({key:'',offset:0});
  filters.forEach(filter=>filter.reset());
  filterTrigger.current?.focus({preventScroll:true});
 }
 const setOffset=(value:number)=>setPage({key:pageKey,offset:value});
 const refreshable=(data?.kind==='problems'?data.records:[]).filter(value=>{try{platformProblem((value as Problem).url);return true;}catch{return false;}}).slice(0,5);
 useEffect(()=>{
  const abort=new AbortController();
  const timer=setTimeout(()=>{
   setRequest({key:requestKey,loading:true,error:''});
   const q=new URLSearchParams({kind,query,platform,status,company,topic,difficulty,sort,offset:String(offset)});
   fetch('/api/tracker?'+q,{signal:abort.signal}).then(async r=>{
    const value=await r.json() as Data&{error?:string};
    if(abort.signal.aborted)return;
    if(!r.ok)throw new Error(value.error||'Tracker could not load.');
    setResult({key:requestKey,value});
    setRequest({key:requestKey,loading:false,error:''});
   }).catch(e=>{
    if(!abort.signal.aborted)setRequest({key:requestKey,loading:false,error:e instanceof Error?e.message:'Tracker could not load. Please retry.'});
   });
  },180);
  return()=>{abort.abort();clearTimeout(timer);};
 },[kind,query,platform,status,company,topic,difficulty,sort,offset,requestKey,revision,retry]);
 return <section className="tracker-browser" aria-label="Filter your learning record">
  <div className="tracker-discovery"><label className="inline-search"><Search size={17}/><input aria-label="Search tracker" placeholder="Problem, pattern, or company…" value={query} onChange={e=>{setPage({key:'',offset:0});setQuery(e.target.value);}}/></label><div className="segmented">{statusOptions.map(([id,label])=><button key={id} aria-pressed={status===id} className={status===id?'selected':''} onClick={()=>{setPage({key:'',offset:0});setStatus(id);}}>{label}</button>)}</div></div>
  <div className="tracker-control-bar"><details className="tracker-filter-disclosure"><summary ref={filterTrigger}><SlidersHorizontal size={16} aria-hidden="true"/>Filters{filterCount>0&&<span className="tracker-filter-count" aria-label={`${filterCount} active ${filterCount===1?'filter':'filters'}`}>{filterCount}</span>}</summary><div className="tracker-filters"><label>Platform<OrbitSelect aria-label="Platform" value={platform} onChange={e=>{setPage({key:'',offset:0});setPlatform(e.target.value);}}><option value="all">All platforms</option><option value="leetcode">LeetCode</option><option value="codeforces">Codeforces</option></OrbitSelect></label><label>Topic<OrbitSelect aria-label="Topic" value={topic} onChange={e=>{setPage({key:'',offset:0});setTopic(e.target.value);}}><option value="">Any topic</option>{facets?.topics?.map(t=><option key={t}>{t}</option>)}</OrbitSelect></label><label>Your difficulty<OrbitSelect aria-label="Your difficulty" value={difficulty} onChange={e=>{setPage({key:'',offset:0});setDifficulty(e.target.value);}}><option value="">Any difficulty</option>{facets?.difficulties.map(d=><option key={d}>{d}</option>)}</OrbitSelect></label><label>Company<OrbitSelect aria-label="Company" value={company} onChange={e=>{setPage({key:'',offset:0});setCompany(e.target.value);}}><option value="">Any company</option>{facets?.companies.map(c=><option key={c}>{c}</option>)}</OrbitSelect></label></div>{kind==='problems'&&<div className="tracker-metadata-status"><small>Platform topics refresh automatically. Your own topics are preserved.{facets?.metadataPending?' '+facets.metadataPending+' awaiting metadata.':''}</small><button className="text-button" disabled={busy||loading||!refreshable.length} onClick={async()=>{setRequest({key:requestKey,loading:false,error:''});const result=await mutate('tracker',{action:'refresh_metadata',ids:refreshable.map(p=>p.id)});if(result)setRetry(n=>n+1);else setRequest(current=>current.key===requestKey?{...current,error:'Topics could not refresh. Existing data is preserved.'}:current);}}><RefreshCw size={14}/>Refresh topics <small>({refreshable.length})</small></button></div>}</details><div className="tracker-sort">{kind==='problems'&&<label><span>Order</span><OrbitSelect aria-label="Order" value={sort} onChange={e=>{setPage({key:'',offset:0});setSort(e.target.value);}}><option value="recent">Latest activity</option><option value="solved">Latest solved</option><option value="title">Problem title</option></OrbitSelect></label>}</div></div>
  {activeFilters.length>0&&<div className="tracker-active-filters" role="group" aria-label="Active filters">
   {activeFilters.map(filter=><button type="button" className="tracker-filter-chip" key={filter.key} aria-label={`Remove ${filter.label.toLowerCase()} filter: ${filter.value}`} onClick={()=>resetFilters([filter])}><span><strong>{filter.label}</strong> · {filter.value}</span><X size={15} aria-hidden="true"/></button>)}
   <button type="button" className="text-button tracker-clear-filters" onClick={()=>resetFilters(activeFilters)}>Clear filters</button>
  </div>}
  <div className="tracker-results-caption" role="status">{loading?'Updating your record…':data?`${data.total} ${data.total===1?(kind==='problems'?'problem':'attempt'):kind} ${data.total===1?'matches':'match'}`:'Your record could not load.'}{!loading&&data&&<span>Full saved history · {kind==='attempts'?'newest first':'sorted by '+(sort==='solved'?'last accepted submission':sort==='title'?'title':'activity')}</span>}</div>
  {error&&<div className="alert" role="alert">{error}<button className="text-button" onClick={()=>setRetry(n=>n+1)}><RefreshCw size={15}/>Retry</button></div>}
  <div className="tracker-column-labels" aria-hidden="true"><span>{kind==='problems'?'Problem & topics':'Submission'}</span><span>{kind==='problems'?'Your difficulty':'Verdict'}</span><span>{kind==='problems'?'Status & last solve':'Active editing'}</span><span>{kind==='problems'?'Journal':'Details'}</span></div>
  <div className="tracker-results" aria-busy={loading}>{(data?.kind===kind?data.records:[]).map(value=>{
   if(kind==='attempts'){const a=value as Attempt&{problemId?:string};return <button className="tracker-result" key={a.id} onClick={()=>open('attempt-view',a.id)}><PlatformIcon provider={a.provider}/><span className="tracker-result-title"><strong>{a.title}</strong><small>{date(a.timestamp)} · {a.practice?.replaceAll('_',' ')||'Attempt'}{a.review?' · '+a.review.classification:''}</small></span><span className={'tracker-verdict '+(/^(accepted|ok)$/i.test(a.verdict)?'accepted':'')}>{a.verdict}</span><span className="tracker-time">{a.timing?`${a.timing.observedSeconds<60?a.timing.observedSeconds+'s':Math.round(a.timing.observedSeconds/60)+'m'} observed`:'Time not captured'}</span><ChevronRight size={16}/></button>;}
   const p=value as Row;const savedLists=listMembership(lists,p);return <div className="tracker-result-wrap" key={p.id}><button className="tracker-result" onClick={()=>open('problem',p.id)}><PlatformIcon provider={p.url.includes('leetcode')?'leetcode':p.url.includes('codeforces')?'codeforces':'manual'}/><span className="tracker-result-title"><strong>{p.title}</strong><small>{problemTopics(p).join(' · ')||(p.platformMetadata?.status==='unavailable'?'Topics unavailable · add yours in the journal':'Topics queued for refresh')} · {p.attemptCount} captured submissions</small>{p.companies?.length?<span className="tracker-company-preview">{p.companies.slice(0,3).map(c=><i key={c.name}>{c.name}</i>)}{p.companies.length>3&&<i>+{p.companies.length-3}</i>}</span>:null}</span><span className="tracker-assessment">{personalDifficulty(p)}</span><span className="tracker-result-date">{p.latestSolve?<><strong>Accepted</strong><small>{date(p.latestSolve.timestamp)}</small></>:p.revision==='Yes'?'Revision needed':'No captured acceptance'}</span><span className="tracker-open-journal"><span>Open journal</span><ChevronRight size={16}/></span></button>{bookmark&&<button className="icon-button tracker-bookmark-button" aria-label={`Save ${p.title} to revision lists${savedLists.length?' · '+savedLists.length+' lists':''}`} title="Revision lists" onClick={()=>bookmark(p.id)}><Bookmark size={17} fill={savedLists.length?'currentColor':'none'}/></button>}</div>;
  })}{!loading&&!error&&data&&!data.records.length&&<div className="journal-empty"><Search size={26}/><h3>No matching records.</h3><p>Try a different search or remove a filter.</p></div>}</div>
  {data&&<footer className="tracker-pagination"><button className="button secondary" disabled={loading||offset===0} onClick={()=>setOffset(Math.max(0,offset-40))}>Previous</button><span>{data.total?`${offset+1}–${Math.min(offset+data.records.length,data.total)} of ${data.total}`:'0 results'}</span><button className="button secondary" disabled={loading||data.next===null} onClick={()=>setOffset(data.next!)}>Next</button></footer>}
 </section>;
}
