import type {Attempt,Problem,Task,Insight,Message,Job,Connection} from '../domain/types';
import {problemIdentity} from '../domain/problem-history.ts';
import {attemptTarget} from '../domain/attempt-target.ts';
import type {ProfileRecent} from '../domain/profile';

export type AttemptReference = Pick<Attempt,'id'|'problemUrl'|'provider'|'providerId'|'title'|'timestamp'|'verdict'>;
export function dashboardDayBounds(day:string){
  const midnight=Date.parse(day+'T00:00:00+05:30'),dayMs=86400_000;
  // Earlier Kolkata offsets differed. The domain's calendar-day filter
  // resolves that hour and any sub-millisecond rounding at the SQL boundary.
  const margin=day<'1946-01-01'?3600_000:1;
  return {start:midnight-margin,end:midnight+dayMs+margin};
}
export type TimingEvidence = {episodeId:string; occurredAt:string; activeMs:number; engagedMs:number|null};
export type TrackerRecords = {problems:Problem[]; attempts:Attempt[]; tasks:Task[]};
export type AttemptRecords = {original:Attempt; peers:Attempt[]; problems:Problem[]};
export type JournalRecords = {
  problem:Problem; attempts:Attempt[]; tasks:Task[]; timing:TimingEvidence[]; insights:Insight[];
  messages:Message[]; jobs:Job[]; editingPeriods:number; associationConflicts:number; associatedIds:string[];
};
export type ProfileProvider = 'all'|'leetcode'|'codeforces';
export type ProfileRecords = {
  attempts:{provider:'leetcode'|'codeforces'; url:string; verdict:string; timestamp:string}[];
  recent:ProfileRecent[]; connections:Pick<Connection,'id'|'data'>[];
};
export function journalAssociation(problem:Pick<Problem,'url'>,refs:AttemptReference[]) {
  const identity=problemIdentity(problem.url),associated=refs.filter(row=>problemIdentity(row.problemUrl)===identity);
  const conflicts=new Set(associated.filter(row=>attemptTarget(row,refs).associationWarning).map(row=>row.id));
  return {identity,associationConflicts:conflicts.size,associatedIds:associated.filter(row=>!conflicts.has(row.id)).map(row=>row.id)};
}
