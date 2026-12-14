'use client';
import {useEffect,useState} from 'react';
import type {buildContestReview,ContestRecommendation,ContestReview} from '@/lib/domain/contest-review';
import type {Workspace} from '@/lib/domain/types';
import {formatDate} from '@/lib/domain/date-format';
import {zone} from '@/lib/domain/planning';
import Dialog from './Dialog';

type Detail=ReturnType<typeof buildContestReview>;
type Draft={goal:string;reflection:string};
const draftFor=(review?:ContestReview):Draft=>({goal:review?.goal||'',reflection:review?.reflection||''});
const dateLabel=(at:string)=>formatDate(new Date(at),'en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:zone});
type Props={
 id:string;busy:boolean;close:()=>void;open:(kind:string,id:string)=>void;
 mutate:(path:string,payload:Record<string,unknown>,method?:string)=>Promise<Workspace|null>;
 latest?:ContestReview;askOrby:(title:string,candidate:ContestRecommendation)=>void;
};

export default function ContestReviewDialog({id,busy,close,open,mutate,latest,askOrby}:Props){
 const [detail,setDetail]=useState<Detail|null>(null),[retry,setRetry]=useState(0),[fetchError,setFetchError]=useState('');
 const [draft,setDraft]=useState<Draft>(draftFor(latest)),[baseline,setBaseline]=useState(latest);
 const [status,setStatus]=useState(''),[confirm,setConfirm]=useState<(()=>void)|null>(null);
 const dirty=draft.goal!==(baseline?.goal||'')||draft.reflection!==(baseline?.reflection||'');
 const saved=latest&&(!detail?.review||latest.version>=detail.review.version)?latest:detail?.review;
 const changedElsewhere=saved?.version!==baseline?.version;
 useEffect(()=>{
  const controller=new AbortController();
  fetch('/api/contest-review?id='+encodeURIComponent(id),{signal:controller.signal}).then(async response=>{
   if(!response.ok)throw new Error('This contest review could not load.');
   const result:Detail=await response.json();
   if(!controller.signal.aborted){
    setDetail(result);
    setBaseline(result.review);setDraft(draftFor(result.review));
   }
  }).catch(()=>{if(!controller.signal.aborted)setFetchError('This contest review could not load. Try again.');});
  return ()=>controller.abort();
 },[id,retry]);
 function leave(action:()=>void){
  if(busy)return false;
  if(dirty){setConfirm(()=>action);return false;}
  return true;
 }
 async function save(){
  if(!detail||busy||!dirty||changedElsewhere)return;
  setStatus('');
  const result=await mutate('contest-review',{id,expectedVersion:baseline?.version??0,...draft},'PATCH');
  if(!result){setStatus('Could not confirm the save. Your draft is still here.');return;}
  const next=result.contestReviews?.[id];
  setBaseline(next);setDraft(draftFor(next));setDetail(previous=>previous?{...previous,review:next}:previous);
  setStatus('Contest notes saved.');
 }
 const item=detail?.contest,rated=item?.record;
 return <Dialog title={item?.title||'Contest review'} onClose={close} beforeClose={()=>leave(close)}>
  <div className="contest-review-dialog">
   {confirm&&<div className="unsaved-note-guard" role="alert"><p>Discard your unsaved contest notes?</p><div className="practice-actions">
    <button className="button secondary" onClick={()=>setConfirm(null)}>Keep editing</button><button className="button secondary" onClick={confirm}>Discard draft</button>
   </div></div>}
   {!detail?<p role="status">{fetchError||'Loading contest review…'}</p>:<>
    <p className="quiet-note">{item?.virtualStart?'Virtual participation':rated?.provider==='leetcode'?'LeetCode reported result':rated?'Codeforces rated result':'Codeforces official participation'} · {dateLabel(item!.date)}</p>
    {rated&&<p>{rated.rank?'Rank #'+rated.rank.toLocaleString('en-IN'):'Rank unavailable'}{rated.solved!=null?' · '+rated.solved+'/'+(rated.total??'?')+' solved':''}{rated.rank&&rated.rating!==null?' · Rating '+Math.round(rated.rating):''}</p>}
    {item?.contestId!==undefined?<p className="quiet-note">{detail.observedAttempts} observed {item.virtualStart?'virtual':'official'} {detail.observedAttempts===1?'submission':'submissions'} · {detail.observedSolved} accepted {detail.observedSolved===1?'problem':'problems'} · {detail.observedPracticeSolves} accepted in {detail.practiceWindow==='after-session'?'later practice':'recorded practice'}. Counts come from saved submissions, so coverage may be partial.</p>:<p className="quiet-note">LeetCode reported your contest result. Orbit hasn’t verified which problems you attempted during this contest, so there’s no upsolve recommendation.</p>}
    {item?.contestId!==undefined&&(detail.candidate?<section className="contest-review-upsolve">
     <h3>One optional upsolve</h3><strong>{detail.candidate.title}</strong>
     <p className="quiet-note">{detail.candidate.check}</p>
     <div className="practice-actions"><button className="button primary" onClick={()=>{const next=()=>{close();open('problem',detail.candidate!.id);};if(leave(next))next();}}>Open problem</button>
     <button className="button secondary" onClick={()=>{const next=()=>askOrby(item.title,detail.candidate!);if(leave(next))next();}}>Check my approach with Orby</button></div>
     <button className="text-button contest-review-link" onClick={()=>{const next=()=>{close();open('attempt-view',detail.candidate!.attemptId);};if(leave(next))next();}}>View {detail.candidate.verdict.toLowerCase().replace(/_/g,' ')} · {dateLabel(detail.candidate.date)}</button>
    </section>:<p className="quiet-note">{detail.ended?'No unsolved problem with a recorded contest attempt is available to suggest.':'An upsolve becomes available once the contest or virtual session is confirmed finished.'}</p>)}
    <section className="contest-review-reflection">
     <h3>Your contest notes</h3>
     <label>Goal <small>Optional</small><textarea rows={2} maxLength={1500} disabled={busy} value={draft.goal} onChange={e=>setDraft(previous=>({...previous,goal:e.target.value}))}/></label>
     <label>Reflection <small>Optional</small><textarea rows={3} maxLength={1500} disabled={busy} value={draft.reflection} onChange={e=>setDraft(previous=>({...previous,reflection:e.target.value}))} placeholder="What would you try differently next time?"/></label>
     {changedElsewhere&&<div className="unsaved-note-guard" role="status"><p>Saved notes changed elsewhere.</p><p>{saved?.goal||'No saved goal'} · {saved?.reflection||'No saved reflection'}</p>
      <button className="button secondary" onClick={()=>{setDraft(draftFor(saved));setBaseline(saved);setStatus('');}}>Load saved notes</button></div>}
     <button type="button" className="button secondary" disabled={busy||!dirty||changedElsewhere} onClick={()=>void save()}>Save notes</button>
     {status&&<p role="status">{status}</p>}
    </section>
   </>}
   {fetchError&&<button className="button secondary" onClick={()=>{setFetchError('');setRetry(n=>n+1);}}>Retry</button>}
  </div>
 </Dialog>;
}
