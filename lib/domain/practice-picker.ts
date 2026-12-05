import {learningAttempt} from './learning-evidence.ts';
import {accepted,problemIdentity} from './problem-history.ts';
import {problemTopics} from './problem-metadata.ts';
import {today} from './planning.ts';
import {recallScheduleStates,type RecallOutcome} from './practice-schedule.ts';
import type {Attempt,Problem,Workspace} from './types.ts';

export type PracticeMode='mixed'|'revision'|'fresh'|'upsolve';
export type PracticePlatform='any'|'leetcode'|'codeforces';
export type PracticeFilter={
 mode:PracticeMode; platform:PracticePlatform; day:string; maxMinutes?:number;
 listId?:string; difficulty?:string; contest?:string; excluded?:readonly string[];
 offered?:ReadonlyMap<string,number>; reviewedThisSession?:boolean;
};
export type RecallEvidence={problemId:string;title:string;at:string;outcome:RecallOutcome};
export type PracticePick={
 problem:Problem; identity:string; mode:Exclude<PracticeMode,'mixed'>;
 rulesVersion:1; reason:string; evidence:Attempt[]; recallEvidence?:RecallEvidence; date?:string; taskId?:string; estimatedMinutes?:number;
};
type PracticeWorkspace=Pick<Workspace,'problems'|'attempts'|'tasks'|'practiceReviews'|'practicePreviouslyAttempted'|'revisionLists'>;

export function practicePlatform(identity:string){
 return identity.startsWith('leetcode:')?'leetcode':identity.startsWith('codeforces:')?'codeforces':'manual';
}
export function practiceDifficulty(problem:Problem):'easy'|'medium'|'hard'|'unknown'{
 const difficulty=(problem.platformDifficulty||problem.difficulty).trim().toLowerCase();
 if(problem.platformRating) return problem.platformRating<=1200?'easy':problem.platformRating<=1800?'medium':'hard';
 return difficulty==='easy'||difficulty==='medium'||difficulty==='hard'?difficulty:'unknown';
}

function level(problem:Problem){
 if(problem.platformRating)return problem.platformRating;
 return {easy:1,medium:2,hard:3,unknown:NaN}[practiceDifficulty(problem)]??NaN;
}

export function practiceContests(attempts:Attempt[]){
 const contests=new Set<string>();
 for(const attempt of attempts){
  const entry=attempt.codeforcesParticipation;
  if(!entry||entry.ghost||!['CONTESTANT','VIRTUAL'].includes(entry.type)||!learningAttempt(attempt))continue;
  contests.add(String(entry.contestId));
 }
 return [...contests];
}

const daysBetween=(end:string,start:string)=>(Date.parse(end)-Date.parse(start))/86400000;
const topics=(p:Problem)=>problemTopics(p).map(topic=>topic.toLowerCase());
const median=(values:number[])=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
const independent=(a:Attempt)=>accepted(a)&&a.assistance.trim().toLowerCase()==='independent';

export function pickPractice(s:PracticeWorkspace,filter:PracticeFilter):PracticePick|undefined{
 const allProblems=new Map<string,Problem>();
 for(const problem of s.problems){
  if(!problem.url)continue;
  const identity=problemIdentity(problem.url);
  if(!allProblems.has(identity))allProblems.set(identity,problem);
 }
 const knownAttempts=new Set(s.practicePreviouslyAttempted||[]);
 const attemptsByProblem=new Map<string,Attempt[]>();
 const topicEvidence=new Map<string,Map<string,Attempt>>();
 const levels=new Map<string,Map<string,number>>();
 const durations=new Map<string,Map<string,number>>();
 for(const attempt of s.attempts){
  if(!learningAttempt(attempt))continue;
  const key=problemIdentity(attempt.problemUrl),problem=allProblems.get(key);
  const attempts=attemptsByProblem.get(key)||[];
  attempts.push(attempt);attemptsByProblem.set(key,attempts);knownAttempts.add(key);
  if(!problem||!independent(attempt))continue;
  const platform=practicePlatform(key);
  const problemLevel=level(problem);
  if(Number.isFinite(problemLevel)){
   const observed=levels.get(platform)||new Map<string,number>();
   observed.set(key,problemLevel);levels.set(platform,observed);
  }
  const seconds=attempt.timing?.engagedAttemptSeconds;
  for(const topic of topics(problem)){
   const group=platform+':'+topic,evidence=topicEvidence.get(group)||new Map<string,Attempt>();
   const prior=evidence.get(key);
   if(!prior||prior.timestamp<attempt.timestamp)evidence.set(key,attempt);
   topicEvidence.set(group,evidence);
   if(seconds&&seconds>0&&seconds<=7200){
    const times=durations.get(group)||new Map<string,number>();
    times.set(key,seconds);durations.set(group,times);
   }
  }
 }
 const transferByTopic=new Map<string,{tag:string;recall:RecallEvidence;attempt:Attempt}>();
 for(const [identity,problem] of allProblems){
  const recall=s.practiceReviews?.[identity]?.lastRecall;
  if(!recall||recall.outcome==='assisted')continue;
  const recalledDay=today(new Date(recall.at));
  if(recalledDay>filter.day)continue;
  const prior=(attemptsByProblem.get(identity)||[]).filter(attempt=>accepted(attempt)&&today(new Date(attempt.timestamp))<recalledDay)
   .sort((left,right)=>right.timestamp.localeCompare(left.timestamp))[0];
  if(!prior)continue;
  for(const tag of topics(problem)){
   const key=practicePlatform(identity)+':'+tag,stored=transferByTopic.get(key);
   if(!stored||stored.recall.at<recall.at||stored.recall.at===recall.at&&problem.id<stored.recall.problemId){
    transferByTopic.set(key,{tag,recall:{problemId:problem.id,title:problem.title,at:recall.at,outcome:recall.outcome},attempt:prior});
   }
  }
 }
 const recalls=recallScheduleStates(s,filter.day),excluded=new Set(filter.excluded);
 const taskMinutesById=new Map(s.tasks.map(task=>[task.id,task.minutes]));
 const plannedMinutes=new Map<string,number>();
 for(const task of s.tasks){
  if(task.track==='dsa'&&task.minutes>0&&task.resource&&!plannedMinutes.has(problemIdentity(task.resource)))plannedMinutes.set(problemIdentity(task.resource),task.minutes);
 }
 const selectedList=s.revisionLists?.find(list=>list.id===filter.listId&&!list.archivedAt);
 const pool=selectedList?new Set(selectedList.items.map(item=>item.identity)):null;
 if(filter.listId&&!pool)return;
 const typicalLevel=new Map([...levels].map(([platform,observed])=>[platform,median([...observed.values()])]));
 const typicalDuration=new Map([...durations].filter(([,group])=>group.size>=3).map(([group,observed])=>[group,median([...observed.values()])]));
 const corroboratedTopics=new Map([...topicEvidence].flatMap(([group,attempts])=>{
  const evidence=[...attempts.values()].sort((a,b)=>b.timestamp.localeCompare(a.timestamp));
  return new Set(evidence.map(a=>today(new Date(a.timestamp)))).size>=2?[[group,evidence] as const]:[];
 }));
 const fresh:PracticePick[]=[],reviews:PracticePick[]=[],upsolves:PracticePick[]=[];
 const evidencePerPick=new Map<string,number>(),reviewRank=new Map<string,{pinned:boolean;overdue:number}>(),distance=new Map<string,number>();
 for(const [identity,problem] of allProblems){
  const platform=practicePlatform(identity),review=s.practiceReviews?.[identity],recall=recalls.get(identity);
  if(excluded.has(identity)||(pool&&!pool.has(identity))||(filter.platform!=='any'&&platform!==filter.platform))continue;
  if(filter.difficulty&&practiceDifficulty(problem)!==filter.difficulty)continue;
  if(!recall?.taskId&&review?.snoozedUntil&&review.snoozedUntil>filter.day)continue;
  const tags=topics(problem);
  const observedDurations=tags.map(tag=>typicalDuration.get(platform+':'+tag)??0);
  const taskMinutes=recall?.taskId?taskMinutesById.get(recall.taskId):plannedMinutes.get(identity);
  // Use the largest observed topic estimate and round up. A short timer or
  // missing history cannot make a strict time filter pass.
  const observedMinutes=Math.ceil(Math.max(0,...observedDurations)/60);
  const estimatedMinutes=taskMinutes&&taskMinutes>0?taskMinutes:observedMinutes||undefined;
  if(filter.maxMinutes!==undefined&&(estimatedMinutes===undefined||estimatedMinutes>filter.maxMinutes))continue;
  const result={problem,identity,estimatedMinutes,rulesVersion:1 as const};
  const typical=typicalLevel.get(platform)??NaN;
  distance.set(identity,Number.isFinite(typical)&&Number.isFinite(level(problem))?Math.abs(typical-level(problem)):Infinity);
  if((recall?.state==='due'||recall?.state==='learning_check')&&recall.date&&recall.date<=filter.day){
   const pinned=Boolean(recall.taskId||review?.pinnedDay);
   reviewRank.set(identity,{pinned,overdue:daysBetween(filter.day,recall.date)/(review?.intervalDays||3)});
   reviews.push({...result,mode:'revision',date:recall.date,taskId:recall.taskId,evidence:[],reason:recall.taskId?'You scheduled this recall on your calendar.':review?.pinnedDay?'You chose this revision day.':'Your saved recall schedule is due.'});
  }
  const previous=attemptsByProblem.get(identity)||[];
  if(filter.contest&&identity.startsWith('codeforces:'+filter.contest+':')&&!problem.lastSolved&&!previous.some(accepted)){
   // A known historical submission outside the recent window could already
   // have covered this item. Defer that ambiguous recommendation.
   if(!knownAttempts.has(identity)||previous.length){
    const contestAttempts=previous.filter(a=>String(a.codeforcesParticipation?.contestId)===filter.contest&&['CONTESTANT','VIRTUAL'].includes(a.codeforcesParticipation?.type||'')&&!a.codeforcesParticipation?.ghost);
    upsolves.push({...result,mode:'upsolve',evidence:contestAttempts.slice(0,2),reason:contestAttempts.length?'You attempted this problem during the selected contest.':'This saved problem is from the contest you selected.'});
   }
  }
  if(platform==='manual'||knownAttempts.has(identity)||problem.lastSolved||problem.submissionUrl||recall?.taskId||review&&!review.paused)continue;
  const evidence=tags.map(tag=>({tag,attempts:corroboratedTopics.get(platform+':'+tag)||[]}))
   .filter(match=>match.attempts.length)
   .sort((a,b)=>b.attempts.length-a.attempts.length||a.tag.localeCompare(b.tag))[0];
  const transfer=tags.flatMap(tag=>{const match=transferByTopic.get(platform+':'+tag);return match?[match]:[];})
   .sort((a,b)=>b.recall.at.localeCompare(a.recall.at)||a.tag.localeCompare(b.tag))[0];
  if(!transfer&&!evidence&&!pool&&!(filter.platform!=='any'&&filter.difficulty))continue;
  evidencePerPick.set(identity,evidence?.attempts.length||0);
  fresh.push({...result,mode:'fresh',recallEvidence:transfer?.recall,evidence:transfer?[transfer.attempt]:(evidence?.attempts.slice(0,3)||[]),
   reason:transfer?'Try applying '+transfer.tag+' to a new problem after recalling the approach on '+transfer.recall.title+'.':evidence?'This uses '+evidence.tag+', a topic you solved independently on separate days.':pool?'This is in the list you chose and has no recorded attempt.':'This matches the platform and difficulty you chose.'});
 }
 const tie=(a:PracticePick,b:PracticePick)=>(filter.offered?.get(a.identity)??0)-(filter.offered?.get(b.identity)??0)||a.identity.localeCompare(b.identity);
 reviews.sort((a,b)=>{
  const left=reviewRank.get(a.identity)!,right=reviewRank.get(b.identity)!;
  return Number(right.pinned)-Number(left.pinned)||right.overdue-left.overdue||tie(a,b);
 });
 upsolves.sort((a,b)=>Number(Boolean(b.evidence.length))-Number(Boolean(a.evidence.length))||distance.get(a.identity)!-distance.get(b.identity)!||tie(a,b));
 fresh.sort((a,b)=>Number(Boolean(b.recallEvidence))-Number(Boolean(a.recallEvidence))||evidencePerPick.get(b.identity)!-evidencePerPick.get(a.identity)!||distance.get(a.identity)!-distance.get(b.identity)!||tie(a,b));
 if(filter.mode==='revision')return reviews[0];
 if(filter.mode==='upsolve')return upsolves[0];
 if(filter.mode==='fresh')return fresh[0];
 if(filter.reviewedThisSession&&fresh.length)return fresh[0];
 return reviews[0]||upsolves[0]||fresh[0];
}
