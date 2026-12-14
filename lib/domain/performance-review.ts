import {accepted,problemIdentity} from './problem-history.ts';
import {providerProfile,type CodingPlatform,type ContestRecord} from './profile.ts';
import {learningAttempt} from './learning-evidence.ts';
import {practiceFailure} from './learning-profile.ts';
import {zone} from './planning.ts';
import {formatDate} from './date-format.ts';
import type {Attempt,Workspace} from './types.ts';

const compareDates=(left:ContestRecord,right:ContestRecord)=>Date.parse(right.timestamp)-Date.parse(left.timestamp)||left.id.localeCompare(right.id);
const contestDate=(at:string)=>formatDate(new Date(at),'en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:zone});
export type ReviewEvidence={kind:'attempt-view'|'problem';id:string;label:string};

export function recentContestPerformance(s:Pick<Workspace,'connections'|'attempts'|'problems'>,now=Date.now()){
 const records=s.connections.flatMap(connection=>{
  if(connection.id!=='leetcode'&&connection.id!=='codeforces')return [];
  return (providerProfile(connection).contests||[]).filter(item=>item.provider===connection.id&&Date.parse(item.timestamp)<=now);
 }).sort(compareDates);
 const latest=records[0];
 if(!latest)return;
 const previous=records.find(record=>record.provider===latest.provider&&Date.parse(record.timestamp)<Date.parse(latest.timestamp)&&record.rank!==null);
 const official=latest.provider==='codeforces'
  ?s.attempts.filter(attempt=>attempt.provider==='codeforces'&&learningAttempt(attempt)&&
    attempt.codeforcesParticipation?.source==='codeforces-api'&&attempt.codeforcesParticipation.type==='CONTESTANT'&&!attempt.codeforcesParticipation.ghost&&
    'codeforces:'+attempt.codeforcesParticipation.contestId===latest.id&&
    problemIdentity(attempt.problemUrl).startsWith(latest.id+':'))
  :[];
 const rounds=new Map<string,Attempt[]>();
 for(const attempt of official){
  const key=problemIdentity(attempt.problemUrl),group=rounds.get(key)||[];
  if(!group.some(item=>item.providerId===attempt.providerId))group.push(attempt);
  rounds.set(key,group);
 }
 const resolved=[...rounds.values()].filter(group=>group.some(accepted));
 const anyAccepted=new Set(s.attempts.filter(attempt=>learningAttempt(attempt)&&accepted(attempt)).map(attempt=>problemIdentity(attempt.problemUrl)));
 for(const problem of s.problems)if(problem.lastSolved)anyAccepted.add(problemIdentity(problem.url));
 const unresolved=[...rounds].filter(([key,group])=>!anyAccepted.has(key)&&group.every(attempt=>practiceFailure(attempt.verdict)))
  .map(([,group])=>group.sort((a,b)=>b.timestamp.localeCompare(a.timestamp)||a.id.localeCompare(b.id)))
  .sort((a,b)=>b.length-a.length||b[0].timestamp.localeCompare(a[0].timestamp));
 const replay=unresolved[0];
 const delta=latest.rank!==null&&latest.rating!==null&&latest.previousRating!=null?Math.round(latest.rating-latest.previousRating):undefined;
 return {
  id:latest.id,title:latest.title,platform:latest.provider as CodingPlatform,date:contestDate(latest.timestamp),
  rank:latest.rank,solved:latest.solved,total:latest.total,ratingChange:delta,
  observedAccepted:official.length?resolved.length:undefined,observedProblems:official.length?rounds.size:undefined,
  point:replay?{
   text:replay[0].title+' · '+replay.length+' unsuccessful '+(replay.length===1?'submission':'submissions')+' in this round.',
   evidence:{kind:'attempt-view' as const,id:replay[0].id,label:'View contest attempt'},
  }:latest.solved!=null&&latest.total!=null&&latest.solved<latest.total?{
   text:'Problem-level attempts are unavailable for this contest.',
  }:undefined,
  comparison:latest.rank!==null&&previous
   ?'Previous ranked result on this platform: #'+previous.rank!.toLocaleString('en-IN')+' at '+previous.title+'.':undefined,
 };
}
