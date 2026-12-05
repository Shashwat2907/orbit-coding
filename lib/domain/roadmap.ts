import type {Task,Workspace} from './types.ts';
import {addDays,complete,weekday} from './planning.ts';

export type RoadmapTrack='all'|'dsa'|'web';

// A task can occupy several days. Count it once in the weekly summary, but
// retain every approved continuation in the daily ledger.
export function roadmapWeek(s:Pick<Workspace,'tasks'|'studyBlocks'>,day:string,track:RoadmapTrack='all'){
 const start=addDays(day,-((weekday(day)+6)%7)),end=addDays(start,6);
 const allocated=new Map<string,Set<string>>();
 for(const block of s.studyBlocks||[]){
  if(block.date<start||block.date>end)continue;
  if(!allocated.has(block.date))allocated.set(block.date,new Set());
  allocated.get(block.date)!.add(block.taskId);
 }
 const unique=new Map<string,Task>();
 const days=Array.from({length:7},(_,i)=>{
  const date=addDays(start,i),seen=new Set<string>();
  const tasks=s.tasks.filter(task=>{
   if((track!=='all'&&task.track!==track)||seen.has(task.id))return false;
   if(task.date!==date&&!allocated.get(date)?.has(task.id))return false;
   seen.add(task.id);unique.set(task.id,task);return true;
  });
  return {date,tasks};
 });
 return {start,end,days,total:unique.size,completed:[...unique.values()].filter(complete).length};
}
