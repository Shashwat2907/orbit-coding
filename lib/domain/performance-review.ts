import {accepted,problemIdentity} from './problem-history.ts';
import {providerProfile,type CodingPlatform,type ContestRecord} from './profile.ts';
import {learningAttempt} from './learning-evidence.ts';
import {problemTopics} from './problem-metadata.ts';
import {today,zone} from './planning.ts';
import {formatDate} from './date-format.ts';
import type {Attempt,Workspace} from './types.ts';

const compareDates=(left:ContestRecord,right:ContestRecord)=>Date.parse(right.timestamp)-Date.parse(left.timestamp)||left.id.localeCompare(right.id);
const terminal=(verdict:string)=>/^(wrong answer|time limit exceeded|memory limit exceeded|runtime error|compilation error|presentation error)$/i.test(verdict.replaceAll('_',' '));
const contestDate=(at:string)=>formatDate(new Date(at),'en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:zone});
export type ReviewEvidence={kind:'attempt-view'|'problem';id:string;label:string};
export type SkillObservation={kind:'Strength'|'Weakness to check';text:string;evidence:ReviewEvidence[]};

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
 const unresolved=[...rounds].filter(([key,group])=>!anyAccepted.has(key)&&group.every(attempt=>terminal(attempt.verdict)))
  .map(([,group])=>group.sort((a,b)=>b.timestamp.localeCompare(a.timestamp)||a.id.localeCompare(b.id)))
  .sort((a,b)=>b.length-a.length||b[0].timestamp.localeCompare(a[0].timestamp));
 const replay=unresolved[0];
 const delta=latest.rank!==null&&latest.rating!==null&&latest.previousRating!=null?Math.round(latest.rating-latest.previousRating):undefined;
 return {
  id:latest.id,title:latest.title,platform:latest.provider as CodingPlatform,date:contestDate(latest.timestamp),
  rank:latest.rank,solved:latest.solved,total:latest.total,ratingChange:delta,
  observedAccepted:official.length?resolved.length:undefined,observedProblems:official.length?rounds.size:undefined,
  point:replay?{
   text:replay.length>1?'Review '+replay[0].title+'. It had '+replay.length+' unsuccessful submissions in this round. Trace a boundary case from the last attempt.':
    'Revisit '+replay[0].title+'. Start by tracing a small example from your last contest attempt.',
   evidence:{kind:'attempt-view' as const,id:replay[0].id,label:'View contest attempt'},
  }:latest.solved!=null&&latest.total!=null&&latest.solved<latest.total?{
   text:'You solved '+latest.solved+' of '+latest.total+' problems. Start your review with one problem you remember getting stuck on.',
  }:undefined,
  comparison:latest.rank!==null&&previous
   ?'Previous ranked result on this platform: #'+previous.rank!.toLocaleString('en-IN')+' at '+previous.title+'.':undefined,
 };
}

const attemptLink=(attempt:Attempt):ReviewEvidence=>({kind:'attempt-view',id:attempt.id,label:attempt.title+' · '+contestDate(attempt.timestamp)});
export function skillObservations(s:Pick<Workspace,'attempts'|'problems'|'practiceReviews'>,day=today()):SkillObservation[]{
 // Work from the recent projected history. Older attempts outside it carry
 // no positive evidence. Problem acceptance summaries still block stale gaps.
 const attempts=s.attempts.filter(attempt=>learningAttempt(attempt)&&Number.isFinite(Date.parse(attempt.timestamp))&&today(new Date(attempt.timestamp))<=day);
 const byProblem=new Map<string,Attempt[]>();
 const problemByKey=new Map(s.problems.map(problem=>[problemIdentity(problem.url),problem]));
 for(const attempt of attempts){
  const key=problemIdentity(attempt.problemUrl),group=byProblem.get(key)||[];
  group.push(attempt);byProblem.set(key,group);
 }
 type Signal={label:string;positive:Attempt[];negative:Attempt[];recalls:ReviewEvidence[]};
 const topics=new Map<string,Signal>();
 for(const [key,group] of byProblem){
  const problem=problemByKey.get(key);
  if(!problem)continue;
  const independent=group.filter(attempt=>accepted(attempt)&&attempt.assistance.trim().toLowerCase()==='independent').sort((a,b)=>b.timestamp.localeCompare(a.timestamp))[0];
  const failure=group.filter(attempt=>terminal(attempt.verdict)).sort((a,b)=>b.timestamp.localeCompare(a.timestamp))[0];
  const latestAcceptance=group.filter(accepted).sort((a,b)=>b.timestamp.localeCompare(a.timestamp))[0];
  const recall=s.practiceReviews?.[key]?.lastRecall;
  const recallDay=recall&&today(new Date(recall.at));
  const delayed=independent&&recall&&recall.outcome!=='assisted'&&recallDay&&recallDay<=day&&recallDay>today(new Date(independent.timestamp));
  for(const label of problemTopics(problem)){
   const tag=label.toLowerCase(),signal=topics.get(tag)||{label,positive:[],negative:[],recalls:[]};
   if(independent&&(!recall||recall.outcome!=='assisted'||recall.at<independent.timestamp))signal.positive.push(independent);
   if(failure&&!problem.lastSolved&&!problem.submissionUrl&&!latestAcceptance)signal.negative.push(failure);
   if(delayed)signal.recalls.push({kind:'problem',id:problem.id,label:problem.title+' · recall '+contestDate(recall.at)});
   topics.set(tag,signal);
  }
 }
 const separateDays=(group:Attempt[])=>new Set(group.map(attempt=>today(new Date(attempt.timestamp)))).size>=2;
 const strength=[...topics.values()].filter(signal=>signal.recalls.length&&separateDays(signal.positive))
  .sort((a,b)=>b.positive.length-a.positive.length||a.label.localeCompare(b.label))[0];
 const weakness=[...topics.values()].filter(signal=>separateDays(signal.negative))
  .sort((a,b)=>b.negative.length-a.negative.length||a.label.localeCompare(b.label))[0];
 const result:SkillObservation[]=[];
 if(strength)result.push({kind:'Strength',text:'You solved '+strength.positive.length+' '+strength.label+' problems independently and later recalled an approach unaided.',evidence:[...strength.positive.slice(0,2).map(attemptLink),strength.recalls[0]]});
 if(weakness)result.push({kind:'Weakness to check',text:'Unsuccessful submissions on '+weakness.negative.length+' '+weakness.label+' problems on separate days. Review the attempts to see what they have in common.',evidence:weakness.negative.slice(0,2).map(attemptLink)});
 return result;
}
