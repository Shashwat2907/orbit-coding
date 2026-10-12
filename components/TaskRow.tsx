'use client';
import {Check, ChevronRight, Code2, LayoutDashboard} from 'lucide-react';
import type {Task} from '@/lib/domain/types';
import {complete, remaining} from '@/lib/domain/planning';

export default function TaskRow({task: t, open, showDate = false}: {task: Task; open: (kind: string, id: string) => void; showDate?: boolean}) {
  return <button className={'task-row ' + (complete(t) ? 'is-complete' : '')} onClick={() => open('task', t.id)}>
    <span className={'task-mark ' + t.track}>{complete(t) ? <Check size={15}/> : t.track === 'dsa' ? <Code2 size={16}/> : <LayoutDashboard size={16}/>}</span>
    <span className="task-copy"><span className="task-title">{t.title}</span><span className="task-meta">{t.topic}{showDate && <span>{t.date}</span>}</span></span>
    <span className={'status ' + t.status}>{t.status === 'solved' ? 'Solved · recall pending' : t.status.replace(/_/g, ' ')}</span>
    <span className="task-time">{Math.round(remaining(t))}m</span><ChevronRight size={16} className="row-arrow"/>
  </button>;
}
