import {coachingStyle} from './coaching-thread.ts';
import {archivedEvidence} from './dsa-workspace.ts';
import {learningAttempt,recentWorkspaceAttempts,recentWorkspaceSessions} from './learning-evidence.ts';
import {addDays,today} from './planning.ts';
import {accepted,problemIdentity} from './problem-history.ts';
import {problemTopics} from './problem-metadata.ts';
import {practiceReview,recallScheduleStates,type RecallOutcome} from './practice-schedule.ts';
import type {Attempt,Problem,Workspace} from './types.ts';

const failureExercises={
 'wrong answer':'Trace one small edge case by hand. Write down the expected output before comparing it with your approach.',
 'time limit exceeded':'Estimate the number of operations on the largest valid input. Find the loop or repeated work that determines the bound.',
 'memory limit exceeded':'Estimate extra storage at the largest input size. Identify which data structure holds the most entries.',
 'runtime error':'Trace one boundary input. Check every array index or base case you reach.',
 'compilation error':'Read the first compiler diagnostic and isolate the smallest expression that produces it.',
 'presentation error':'Write the exact expected output for a sample and compare spacing and newlines.',
} as const;

export type PracticeFailure=keyof typeof failureExercises;
export function practiceFailure(verdict:string):PracticeFailure|undefined{
 const value=verdict.trim().toLowerCase().replaceAll('_',' ');
 return Object.hasOwn(failureExercises,value)?value as PracticeFailure:undefined;
}

type Platform='leetcode'|'codeforces';
type AttemptEvidence={kind:'attempt-view';id:string;title:string;at:string;provider:Platform;verdict:PracticeFailure|'accepted'};
type RecallEvidence={kind:'problem';id:string;title:string;at:string;outcome:Exclude<RecallOutcome,'assisted'>};
type ProfileEvidence=AttemptEvidence|RecallEvidence;
type Observation={
 kind:'repeated-verdict'|'delayed-recall';topic:string;platform:Platform;evidence:ProfileEvidence[];
 text:string;limits:string;next:{problemId:string;title:string;exercise:string};
};
type PracticeAttempt={attempt:Attempt;day:string};
type ProblemRecord={problem:Problem;platform:Platform;attempts:PracticeAttempt[];topics:string[]};
type ProfileSource=Pick<Workspace,'attempts'|'problems'|'practiceReviews'|'tasks'|'sessions'|'settings'>;

const newestFirst=(a:Attempt,b:Attempt)=>b.timestamp.localeCompare(a.timestamp);
const attemptEvidence=(record:ProblemRecord,{attempt}:PracticeAttempt,verdict:AttemptEvidence['verdict']):AttemptEvidence=>({
 kind:'attempt-view',id:attempt.id,title:record.problem.title,at:attempt.timestamp,provider:record.platform,verdict,
});
const matchesTopic=(topic:string)=>topic.toLowerCase();

export function learningProfile(s:ProfileSource,asOf=new Date()){
 const day=today(asOf),earliestDay=addDays(day,-89),end=asOf.getTime();
 const sessions=recentWorkspaceSessions(s.sessions),knownSessions=new Set(sessions.map(session=>session.id));
 const archive=archivedEvidence({...s,sessions}),schedule=recallScheduleStates(s,day);
 const problems=new Map(s.problems.map(problem=>[problemIdentity(problem.url),problem]));
 const records=new Map<string,ProblemRecord>();
 for(const attempt of recentWorkspaceAttempts(s.attempts)){
  const {provider,timestamp,problemUrl}=attempt,at=Date.parse(timestamp);
  if((provider!=='leetcode'&&provider!=='codeforces')||!Number.isFinite(at)||at>end||!learningAttempt(attempt)||
    archive.tasks.has(attempt.taskId||'')||attempt.sessionId&&(!knownSessions.has(attempt.sessionId)||archive.sessions.has(attempt.sessionId)))continue;
  const attemptDay=today(new Date(at)),key=problemIdentity(problemUrl),problem=problems.get(key);
  if(!problem||!key.startsWith(provider+':')||attemptDay<earliestDay)continue;
  const record=records.get(key)??{platform:provider,problem,attempts:[],topics:problemTopics(problem)};
  record.attempts.push({attempt,day:attemptDay});
  records.set(key,record);
 }

 type Signal={record:ProblemRecord;sample:PracticeAttempt;verdict:AttemptEvidence['verdict'];recall?:RecallEvidence};
 type Group={topic:string;samples:Signal[]};
 const groups=new Map<string,Group>();
 function collect(record:ProblemRecord,sample:PracticeAttempt,verdict:Signal['verdict'],recall?:RecallEvidence){
  for(const topic of record.topics){
   const key=JSON.stringify([record.platform,matchesTopic(topic),verdict]);
   const group=groups.get(key)??{topic,samples:[]};
   group.samples.push({record,sample,verdict,recall});
   groups.set(key,group);
  }
 }
 for(const record of records.values()){
  const review=practiceReview(s,record.problem),saved=review?.lastRecall;
  const recallAt=Date.parse(saved?.at??'');
  const recall=saved&&recallAt<=end&&!archive.tasks.has(saved.taskId||'')?saved:undefined;
  const independent=record.attempts.find(({attempt})=>accepted(attempt)&&attempt.assistance?.trim().toLowerCase()==='independent');
  if(independent&&!(recall?.outcome==='assisted'&&recallAt>Date.parse(independent.attempt.timestamp))){
   const outcome=recall?.outcome;
   const delayed=recall&&(outcome==='confident'||outcome==='difficult')&&today(new Date(recallAt))>independent.day?{
    kind:'problem' as const,id:record.problem.id,title:record.problem.title,at:recall.at,outcome,
   }:undefined;
   collect(record,independent,'accepted',delayed);
  }
  if(record.problem.lastSolved||record.problem.submissionUrl||record.attempts.some(({attempt})=>accepted(attempt)))continue;
  const latest=record.attempts[0],failure=practiceFailure(latest.attempt.verdict);
  if(failure)collect(record,latest,failure);
 }

 const observations:Observation[]=[];
 for(const {topic,samples} of groups.values()){
  samples.sort((a,b)=>newestFirst(a.sample.attempt,b.sample.attempt)||a.sample.attempt.id.localeCompare(b.sample.attempt.id));
  const strength=samples[0].verdict==='accepted';
  const first=strength?samples.find(({recall})=>recall):samples[0];
  const second=first&&samples.find(({sample})=>sample.day!==first.sample.day);
  if(!first||!second)continue;
  const target=[first,second].map(({record})=>record.problem).find(problem=>schedule.get(problemIdentity(problem.url))?.state==='due')??
   [first,second].map(({record})=>record.problem).find(problem=>{
    const revision=practiceReview(s,problem);
    return !revision?.paused&&(!revision?.snoozedUntil||revision.snoozedUntil<=day);
   });
  if(!target)continue;
  const platform=first.record.platform,platformLabel=platform==='leetcode'?'LeetCode':'Codeforces';
  const evidence:ProfileEvidence[]=[attemptEvidence(first.record,first.sample,first.verdict),attemptEvidence(second.record,second.sample,second.verdict)];
  if(first.recall)evidence.push(first.recall);
  observations.push({
   kind:strength?'delayed-recall':'repeated-verdict',topic,platform,evidence,
   text:strength?`You recorded independent solves on two ${platformLabel} problems tagged ${topic} and later reported recalling one approach without help.`:
    `Two ${platformLabel} problems tagged ${topic} received ${first.verdict} verdicts on different days. Neither has an acceptance in the recent records.`,
   limits:strength?'The recall is self-reported and used a problem you had seen before. Performance on a new variation is untested.':
    'The judge verdicts identify an outcome. The reason for each result and the help used are unverified by this pattern.',
   next:{problemId:target.id,title:target.title,exercise:first.verdict==='accepted'?
    'Pick a boundary case you have not traced before. Reconstruct the approach and explain why it still works before checking your saved solution.':failureExercises[first.verdict]},
  });
 }
 observations.sort((a,b)=>Number(a.kind==='delayed-recall')-Number(b.kind==='delayed-recall')||
  b.evidence[0].at.localeCompare(a.evidence[0].at)||a.topic.localeCompare(b.topic)||a.platform.localeCompare(b.platform));
 return {version:1 as const,coachingStyle:coachingStyle(s.settings),observations};
}

export function requestedPracticeHistory(text:string){
 return /\b(?:practice|revise|revisit|work on)\b/i.test(text)&&/\b(?:based on|using|from|look at|check) my (?:tracker|(?:saved |recent |past )?(?:attempts|submissions|practice history))\b/i.test(text);
}

export function coachingProfileEvidence(profile:ReturnType<typeof learningProfile>,problem:Problem|undefined,question:string){
 const topics=problem?new Set(problemTopics(problem).map(matchesTopic)):undefined;
 const platform=problem?problemIdentity(problem.url).split(':')[0]:undefined;
 const general=/\bwhat should i (?:practice|revise|revisit|work on)(?: next)?[,. ]+(?:based on|using|from) my (?:tracker|(?:saved |recent |past )?(?:attempts|submissions|practice history))(?: please)?\s*[?.!]*\s*$/i.test(question);
 const observation=topics?profile.observations.find(item=>item.platform===platform&&topics.has(matchesTopic(item.topic))):
  profile.observations.find(item=>new RegExp(`(?:^|[^\\p{L}\\p{N}])${item.topic.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}(?=$|[^\\p{L}\\p{N}])`,'iu').test(question))??
  (general?profile.observations[0]:undefined);
 if(!observation)return;
 return {
  version:profile.version,kind:observation.kind,exercise:observation.next.exercise,
  evidence:observation.evidence.map(item=>item.kind==='attempt-view'?
   {kind:'submission',id:item.id,at:item.at,provider:item.provider,verdict:item.verdict,...(observation.kind==='delayed-recall'?{assistance:'reported independent'}:{})} as const:
   {kind:'self-reported recall',at:item.at,outcome:item.outcome} as const),
 };
}
