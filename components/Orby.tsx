'use client';
import {Component, lazy, Suspense, useEffect, useState, type ReactNode} from 'react';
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

export default function Orby({state = 'idle', className = '', interactive = true}: {state?: string; className?: string; interactive?: boolean}) {
  const [visible, setVisible] = useState(false), [reduced, setReduced] = useState(true);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { setVisible(!document.hidden); setReduced(media.matches || document.documentElement.dataset.motion === 'off'); };
    const observer = new MutationObserver(update); observer.observe(document.documentElement, {attributes: true, attributeFilter: ['data-motion']});
    update(); media.addEventListener('change', update); document.addEventListener('visibilitychange', update);
    return () => { observer.disconnect(); media.removeEventListener('change', update); document.removeEventListener('visibilitychange', update); };
  }, []);
  const fallback = <OrbyMark state={state}/>;
  return <div className={'orby-character ' + className} role="img" aria-label={`Orby is ${state}`}>
    {visible ? <SceneBoundary fallback={fallback}><Suspense fallback={fallback}><Scene state={state} reduced={reduced} interactive={interactive}/></Suspense></SceneBoundary> : fallback}
  </div>;
}
