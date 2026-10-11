import type {Task} from '@/lib/domain/types';
import {complete,remaining} from '@/lib/domain/planning';
import TaskRow from './TaskRow';

export default function RoadmapDay({date,title,capacity,maintenance,tasks,open,showDate}:{date:string;title:string;capacity:string;maintenance:boolean;tasks:Task[];open:(kind:string,id:string)=>void;showDate:boolean}){
 const recall=tasks.filter(t=>t.title==='Short recall + trace'),group=recall.length>1;
 const rows=group?tasks.filter(t=>t.title!=='Short recall + trace'):tasks;
 return <section className="roadmap-day" aria-label={title}><header className="roadmap-day-heading"><h3>{title}</h3><span className="day-completion">{tasks.filter(complete).length}/{tasks.length}</span><span>{tasks.reduce((n,t)=>n+remaining(t),0)}m · {capacity}{maintenance?' · maintenance':''}</span></header>{rows.map(t=><TaskRow key={t.id} task={t} open={open} showDate={showDate}/>)}{group&&<details className="recall-group"><summary><span>Short recall + trace</span><small>{recall.length} recall tasks · {date}</small></summary>{recall.map(t=><TaskRow key={t.id} task={t} open={open} showDate={showDate}/>)}</details>}{!tasks.length&&<p className="empty">No tasks scheduled.</p>}</section>;
}
