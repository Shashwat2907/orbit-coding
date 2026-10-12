'use client';
import {Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
const Scene = lazy(() => import('./OrbyScene'));

export function OrbyMark({state = 'idle'}: {state?: string}) {
  const thinking = state === 'thinking', resting = state === 'resting';
  return <svg className="orby-mark" viewBox="0 0 100 100" aria-hidden="true">
    <path d="M30 24 24 13M70 24l8-13" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round"/>
    <path d="M17 42c0-15 13-24 33-24s33 9 33 24v23c0 13-13 20-33 20S17 78 17 65Z" fill="currentColor"/>
    <path d="M27 43c0-7 8-11 23-11s23 4 23 11v13c0 9-8 14-23 14S27 65 27 56Z" fill="var(--orby-face,#353243)"/>
    <path d={resting ? 'M35 50h8m14 0h8' : thinking ? 'M36 48v8m23-9 5 4' : 'M38 46v10m24-10v10'} stroke="var(--orby-eye,#ddd6ff)" strokeWidth="5" strokeLinecap="round"/>
    <path d="M44 61q6 4 12 0" fill="none" stroke="var(--orby-eye,#ddd6ff)" strokeWidth="2" strokeLinecap="round"/>
    <path d="m20 55-9 8m69-8 9 8M36 83v6m28-6v6" stroke="currentColor" strokeWidth="7" strokeLinecap="round"/>
  </svg>;
}

class SceneBoundary extends Component<{children: ReactNode; fallback: ReactNode}, {failed: boolean}> {
  state = {failed: false};
  static getDerivedStateFromError() { return {failed: true}; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export default function Orby({state = 'idle', className = '', interactive = true, level = 0}: {state?: string; className?: string; interactive?: boolean; level?:number}) {
  const [ready,setReady]=useState(false),[failed,setFailed]=useState(false);
  const reveal=useCallback(()=>setReady(true),[]),fail=useCallback(()=>{setFailed(true);setReady(false);},[]);
  const gaze=useRef({x:0,y:0});
  const [reaction,setReaction]=useState(''),[engaged,setEngaged]=useState(false),reactionTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const activity=useMemo(()=>({state,reaction}),[state,reaction]),[restedActivity,setRestedActivity]=useState<typeof activity|null>(null),resting=restedActivity===activity;
  useEffect(()=>{if(activity.state!=='idle'&&activity.state!=='attentive')return;const timer=setTimeout(()=>setRestedActivity(activity),20000);return()=>clearTimeout(timer);},[activity]);
  useEffect(()=>()=>{if(reactionTimer.current)clearTimeout(reactionTimer.current);},[]);
  const activeState=['thinking','listening','speaking','pointing'].includes(state)?state:reaction||(resting&&!engaged?'resting':state);
  function greet(){setReaction('greeting');if(reactionTimer.current)clearTimeout(reactionTimer.current);reactionTimer.current=setTimeout(()=>setReaction(''),2000);}
  useEffect(()=>{const celebrate=()=>{setReaction('celebrating');if(reactionTimer.current)clearTimeout(reactionTimer.current);reactionTimer.current=setTimeout(()=>setReaction(''),2500);};window.addEventListener('orbit-progress',celebrate);return()=>window.removeEventListener('orbit-progress',celebrate);},[]);
  const [visible, setVisible] = useState(false), [reduced, setReduced] = useState(true);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { setVisible(true); setReduced(media.matches || document.documentElement.dataset.motion === 'off'); };
    const observer = new MutationObserver(update); observer.observe(document.documentElement, {attributes: true, attributeFilter: ['data-motion']});
    update(); media.addEventListener('change', update); document.addEventListener('visibilitychange', update);
    return () => { observer.disconnect(); media.removeEventListener('change', update); document.removeEventListener('visibilitychange', update); };
  }, []);
  const fallback = <OrbyMark state={activeState}/>;
  return <div className={'orby-character ' + className} data-state={activeState} data-ready={ready} onPointerEnter={()=>setEngaged(true)} onPointerMove={e=>{const r=e.currentTarget.getBoundingClientRect();gaze.current={x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2};}} onPointerLeave={()=>{setEngaged(false);gaze.current={x:0,y:0};}}>
    <div className="orby-placeholder" aria-hidden="true">{fallback}</div>
    {visible&&!failed&&<SceneBoundary fallback={null}><Suspense fallback={null}><Scene state={activeState} reduced={reduced} interactive={interactive} gaze={gaze} level={level} onReady={reveal} onError={fail}/></Suspense></SceneBoundary>}
    {interactive&&<button className="orby-greet" aria-label="Say hello to Orby" onClick={greet} onFocus={()=>setEngaged(true)} onBlur={()=>setEngaged(false)} title="Say hello"><span className="sr-only">Say hello to Orby</span></button>}<span className="sr-only" role="status">Orby is {activeState}</span>
  </div>;
}
