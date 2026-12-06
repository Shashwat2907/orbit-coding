import {z} from 'zod';
import {participationFromAuthor,type ParticipationGroup} from './codeforces-participation.ts';
import {learningAttempt} from './learning-evidence.ts';
import {accepted,problemIdentity} from './problem-history.ts';
import {providerProfile,type ContestRecord} from './profile.ts';
import type {Attempt,Workspace} from './types.ts';

export const contestReviewId=z.string().regex(/^(?:leetcode:[1-9]\d{0,15}|codeforces:[1-9]\d{0,15}(?::VIRTUAL:[1-9]\d{0,15})?)$/);
const text=z.string().trim().max(1500);
const review=z.object({goal:text,reflection:text,version:z.number().int().positive(),updatedAt:z.iso.datetime()}).strict();
export type ContestReview=z.infer<typeof review>;
export const contestReviewsSchema=z.record(contestReviewId,review).superRefine((records,ctx)=>{
 if(Object.keys(records).length>500)ctx.addIssue({code:'custom',message:'Keep at most 500 saved contest reviews.'});
});
export type ContestSelection={id:string;title:string;date:string;record?:ContestRecord;group?:ParticipationGroup;contestId?:number;virtualStart?:number};

export function contestSelection(s:Pick<Workspace,'connections'>,id:string):ContestSelection|undefined{
 const provider=id.startsWith('leetcode:')?'leetcode':'codeforces';
 const connection=s.connections.find(entry=>entry.id===provider);
 const data=providerProfile(connection);
 if(provider==='leetcode'){
  const record=data.contests?.find(value=>value.id===id&&value.provider===provider);
  if(record)return {id,title:record.title,date:record.timestamp,record};
  return;
 }
 const [,raw,format,start]=id.split(':'),contestId=Number(raw);
 if(!Number.isSafeInteger(contestId)||contestId<=0||format==='VIRTUAL'&&(!Number.isSafeInteger(Number(start))||Number(start)>8640000000000))return;
 const record=data.contests?.find(value=>value.id==='codeforces:'+raw&&value.provider===provider);
 const group=data.codeforcesParticipation?.groups.find(value=>value.contestId===contestId&&!value.ghost&&
  (format==='VIRTUAL'?value.type==='VIRTUAL'&&value.startTimeSeconds===Number(start):value.type==='CONTESTANT'));
 if(format==='VIRTUAL')return group?{id,title:'Virtual Codeforces contest #'+raw,date:new Date(Number(start)*1000).toISOString(),group,contestId,virtualStart:Number(start)}:undefined;
 if(record||group)return {id:'codeforces:'+raw,title:record?.title||'Codeforces contest #'+raw,date:record?.timestamp||group!.lastAt,record,group,contestId};
}

export type ContestFacts={finished:boolean;durationSeconds?:number};
export function buildContestReview(s:Workspace,selection:ContestSelection,facts:ContestFacts|undefined,now=Date.now()){
 const seen=new Set<string>(),round:Attempt[]=[],practice:Attempt[]=[],solved=new Set<string>();
 const pending=new Set<string>();
 const prefix='codeforces:'+selection.contestId+':';
 if(selection.contestId!==undefined){
  for(const a of s.attempts){
   const key=problemIdentity(a.problemUrl);
   if(!key.startsWith(prefix)||!learningAttempt(a))continue;
   if(accepted(a))solved.add(key);
   if(!a.verdict||/^(testing|submitted|pending|judging)$/i.test(a.verdict)){
    pending.add(key);continue;
   }
   if(a.provider!=='codeforces'||seen.has(a.providerId))continue;
   seen.add(a.providerId);
   const saved=a.codeforcesParticipation;
   const party=saved?.source==='codeforces-api'&&saved.contestId===selection.contestId?participationFromAuthor(selection.contestId,{participantType:saved.type,startTimeSeconds:saved.startTimeSeconds,ghost:saved.ghost}):undefined;
   if(!party||party.ghost)continue;
   if(party.type==='PRACTICE')practice.push(a);
   if(selection.virtualStart!==undefined?party.type==='VIRTUAL'&&party.startTimeSeconds===selection.virtualStart:party.type==='CONTESTANT')round.push(a);
  }
 }
 const ended=selection.virtualStart!==undefined
  ?Boolean(facts?.finished&&facts.durationSeconds&&now>=(selection.virtualStart+facts.durationSeconds)*1000)
  :facts?.finished??Boolean(selection.contestId!==undefined&&selection.record&&Date.parse(selection.record.timestamp)<=now);
 const problems=new Map(s.problems.map(p=>[problemIdentity(p.url),p]));
 const observed=new Map<string,Attempt>();
 for(const a of round){
  const key=problemIdentity(a.problemUrl),previous=observed.get(key);
  if(!previous||previous.timestamp<a.timestamp||previous.timestamp===a.timestamp&&previous.id<a.id)observed.set(key,a);
 }
 const candidates=ended?[...observed].flatMap(([key,a])=>{
  const problem=problems.get(key);
  if(!problem||problem.lastSolved||problem.submissionUrl||solved.has(key)||pending.has(key)||/^(failed|skipped|challenged)$/i.test(a.verdict))return [];
  return [{problem,a,key}];
 }):[];
 candidates.sort((a,b)=>a.key.localeCompare(b.key,'en',{numeric:true})||a.a.id.localeCompare(b.a.id));
 const candidate=candidates[0];
 return {
  ended,review:s.contestReviews?.[selection.id],contest:selection,
  observedAttempts:round.length,observedSolved:new Set(round.filter(accepted).map(a=>problemIdentity(a.problemUrl))).size,
  observedPracticeSolves:new Set(practice.filter(a=>accepted(a)&&Date.parse(a.timestamp)>= (selection.virtualStart!==undefined?(facts?.durationSeconds?(selection.virtualStart+facts.durationSeconds)*1000:Infinity):Date.parse(selection.group?.lastAt||selection.date))).map(a=>problemIdentity(a.problemUrl))).size,
  candidate:candidate?{id:candidate.problem.id,title:candidate.problem.title,attemptId:candidate.a.id,verdict:candidate.a.verdict,date:candidate.a.timestamp}:undefined,
 };
}

export function saveContestReview(s:Workspace,selection:ContestSelection,input:{expectedVersion:number;goal:string;reflection:string},now=new Date()){
 const previous=s.contestReviews?.[selection.id];
 if((previous?.version??0)!==input.expectedVersion)return 'conflict';
 if((previous?.goal??'')===input.goal&&(previous?.reflection??'')===input.reflection)return 'unchanged';
 if(!previous&&Object.keys(s.contestReviews||{}).length>=500)return 'limit';
 (s.contestReviews??={})[selection.id]={goal:input.goal,reflection:input.reflection,version:input.expectedVersion+1,updatedAt:now.toISOString()};
 return 'saved';
}
