import {z} from 'zod';
import {participationFromAuthor,type ParticipationGroup} from './codeforces-participation.ts';
import {learningAttempt} from './learning-evidence.ts';
import {accepted,problemIdentity,provisionalVerdict} from './problem-history.ts';
import {providerProfile,type ContestRecord} from './profile.ts';
import type {Attempt,Workspace} from './types.ts';

export const contestReviewId=z.string().regex(/^(?:leetcode:[1-9]\d{0,15}|codeforces:[1-9]\d{0,15}(?::VIRTUAL:[1-9]\d{0,15})?)$/);
const text=z.string().trim().max(1500);
const storedTimestamp=z.iso.datetime({offset:true});
const review=z.object({goal:text,reflection:text,version:z.number().int().positive(),updatedAt:z.iso.datetime()}).strict();
export type ContestReview=z.infer<typeof review>;
export const contestReviewsSchema=z.record(contestReviewId,review).superRefine((records,ctx)=>{
 if(Object.keys(records).length>500)ctx.addIssue({code:'custom',message:'Keep at most 500 saved contest reviews.'});
});
export type ContestSelection={id:string;title:string;date:string;record?:ContestRecord;group?:ParticipationGroup;contestId?:number;virtualStart?:number};

export const contestCoachingSelection=z.object({
 id:contestReviewId,
 attemptId:z.string().min(1).max(180),
 includeSource:z.boolean().default(false),
}).strict();
export type ContestCoachingSelection=z.infer<typeof contestCoachingSelection>;
export type ContestCoachingEvidence={
 title:string;session:'official'|'virtual';attempt:{id:string;title:string;verdict:string;date:string};
 observedAttempts:number;observedSolved:number;observedPracticeSolves:number;practiceWindow:'after-session'|'recorded';statement?:string;
};
export type ContestRecommendation=NonNullable<ReturnType<typeof buildContestReview>['candidate']>;
export type ContestChatHandoff={id:string;title:string;candidate:ContestRecommendation;selected:boolean;segmentId:string|null};
export const contestCoachingPrompt='Help me check my approach to this problem. Ask for my reasoning if you need it, then give me one thing to test before I retry.';

export function contestSelection(s:Pick<Workspace,'connections'>,id:string):ContestSelection|undefined{
 if(!contestReviewId.safeParse(id).success)return;
 const provider=id.startsWith('leetcode:')?'leetcode':'codeforces';
 const connection=s.connections.find(entry=>entry.id===provider);
 const data=providerProfile(connection);
 if(provider==='leetcode'){
  const record=data.contests?.find(value=>value.id===id&&value.provider===provider&&storedTimestamp.safeParse(value.timestamp).success);
  if(record)return {id,title:record.title,date:record.timestamp,record};
  return;
 }
 const [,raw,format,start]=id.split(':'),contestId=Number(raw);
 if(!Number.isSafeInteger(contestId)||contestId<=0||format==='VIRTUAL'&&(!Number.isSafeInteger(Number(start))||Number(start)>8640000000000))return;
 const record=data.contests?.find(value=>value.id==='codeforces:'+raw&&value.provider===provider&&storedTimestamp.safeParse(value.timestamp).success);
 const group=data.codeforcesParticipation?.groups.find(value=>value.contestId===contestId&&!value.ghost&&
  (format==='VIRTUAL'?value.type==='VIRTUAL'&&value.startTimeSeconds===Number(start):value.type==='CONTESTANT'));
 if(format==='VIRTUAL')return group?{id,title:'Virtual Codeforces contest #'+raw,date:new Date(Number(start)*1000).toISOString(),group,contestId,virtualStart:Number(start)}:undefined;
 if(record||group&&storedTimestamp.safeParse(group.lastAt).success)return {id:'codeforces:'+raw,title:record?.title||'Codeforces contest #'+raw,date:record?.timestamp||group!.lastAt,record,group,contestId};
}

export type ContestFacts={finished:boolean;durationSeconds?:number;startTimeSeconds?:number};
const verdictChecks:Readonly<Record<string,string>>={
 WRONG_ANSWER:'Trace the smallest valid boundary case by hand and check where your output first differs.',
 COMPILATION_ERROR:'Read the first compiler diagnostic and check the line it points to.',
 RUNTIME_ERROR:'Trace a smallest valid input and check each array index before accessing it.',
 TIME_LIMIT_EXCEEDED:'Estimate the worst-case operation count using the maximum input sizes.',
 MEMORY_LIMIT_EXCEEDED:'Estimate peak memory from the largest arrays or containers your approach keeps at once.',
 IDLENESS_LIMIT_EXCEEDED:'Check where your program waits for input or needs to flush its output.',
 PRESENTATION_ERROR:'Compare your output line by line with the required format.',
 OUTPUT_LIMIT_EXCEEDED:'Count the lines your largest valid input produces and compare them with the output specification.',
 PARTIAL:'Compare the constraints for the subtasks that passed with the ones your approach still needs to handle.',
};
const contestVerdict=(verdict:string)=>verdict.trim().toUpperCase().replace(/[\s-]+/g,'_');
const positive=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value)&&value>0;
const stableText=(a:string,b:string)=>a<b?-1:a>b?1:0;
const byDate=(a:Attempt,b:Attempt)=>Date.parse(a.timestamp)-Date.parse(b.timestamp)||stableText(a.id,b.id);
const knownDate=(value:string,now:number)=>{
 if(!storedTimestamp.safeParse(value).success)return false;
 const timestamp=Date.parse(value);
 return timestamp>0&&timestamp<=now;
};

function contestObservation(s:Workspace,selection:ContestSelection,facts:ContestFacts|undefined,now:number){
 const round:Attempt[]=[],practice:Attempt[]=[],solved=new Set<string>(),pending=new Set<string>();
 const prefix='codeforces:'+selection.contestId+':';
 const start=selection.virtualStart??facts?.startTimeSeconds;
 const duration=facts?.durationSeconds;
 const sessionEnd=positive(start)&&positive(duration)?(start+duration)*1000:undefined;
 if(selection.contestId!==undefined){
  const submissions=new Map<string,{attempt:Attempt;identity:string}>(),providerIdsByAttempt=new Map<string,string>();
  const ambiguousSubmissions=new Set<string>(),ambiguousAttempts=new Set<string>();
  for(const a of s.attempts){
   const key=problemIdentity(a.problemUrl);
   if(!key.startsWith(prefix)||!learningAttempt(a)||!knownDate(a.timestamp,now))continue;
   if(accepted({verdict:a.verdict.trim()}))solved.add(key);
   if(!a.verdict.trim()||provisionalVerdict(a.verdict)||contestVerdict(a.verdict)==='JUDGING'){
    pending.add(key);continue;
   }
   if(a.provider!=='codeforces'||!a.id.trim()||!a.providerId.trim())continue;
   const previousProviderId=providerIdsByAttempt.get(a.id);
   if(previousProviderId&&previousProviderId!==a.providerId)ambiguousAttempts.add(a.id);
   providerIdsByAttempt.set(a.id,a.providerId);
   const participation=a.codeforcesParticipation;
   const identity=JSON.stringify([key,Date.parse(a.timestamp),participation?.source,participation?.contestId,
    participation?.type,participation?.startTimeSeconds,participation?.ghost===true]);
   const prior=submissions.get(a.providerId);
   if(prior&&prior.identity!==identity)ambiguousSubmissions.add(a.providerId);
   if(!prior||byDate(a,prior.attempt)>0)submissions.set(a.providerId,{attempt:a,identity});
  }
  for(const {attempt:a} of submissions.values()){
   if(ambiguousAttempts.has(a.id)||ambiguousSubmissions.has(a.providerId))continue;
   const saved=a.codeforcesParticipation;
   const party=saved?.source==='codeforces-api'&&saved.contestId===selection.contestId?participationFromAuthor(selection.contestId,{participantType:saved.type,startTimeSeconds:saved.startTimeSeconds,ghost:saved.ghost}):undefined;
   if(!party||party.ghost)continue;
   if(party.type==='PRACTICE')practice.push(a);
   if(selection.virtualStart===undefined){
    if(party.type==='CONTESTANT')round.push(a);
   }else if(party.type==='VIRTUAL'&&party.startTimeSeconds===selection.virtualStart){
    const submittedAt=Date.parse(a.timestamp);
    if(submittedAt>=selection.virtualStart*1000&&(sessionEnd===undefined||submittedAt<=sessionEnd))round.push(a);
   }
  }
 }
 const ended=selection.virtualStart!==undefined
  ?Boolean(facts?.finished&&sessionEnd!==undefined&&now>=sessionEnd)
  :facts?facts.finished&&(sessionEnd===undefined||now>=sessionEnd)
   :Boolean(selection.contestId!==undefined&&selection.record&&knownDate(selection.record.timestamp,now));
 const problems=new Map(s.problems.map(p=>[problemIdentity(p.url),p]));
 const observed=new Map<string,Attempt>();
 for(const a of round){
  const key=problemIdentity(a.problemUrl),previous=observed.get(key);
  if(!previous||byDate(a,previous)>0)observed.set(key,a);
 }
 const previousRating=selection.virtualStart===undefined?selection.record?.previousRating:undefined;
 const candidates=ended?[...observed].flatMap(([key,a])=>{
  const problem=problems.get(key),verdict=contestVerdict(a.verdict);
  if(!problem||problem.lastSolved||problem.submissionUrl||solved.has(key)||pending.has(key)||!Object.hasOwn(verdictChecks,verdict))return [];
  const distance=positive(previousRating)&&positive(problem.platformRating)?Math.abs(problem.platformRating-previousRating):Infinity;
  const check=verdictChecks[verdict];
  return [{problem,a,key,distance,check}];
 }):[];
 candidates.sort((a,b)=>a.distance-b.distance||a.key.localeCompare(b.key,'en',{numeric:true})||stableText(a.a.id,b.a.id));
 const candidate=candidates[0];
 const practiceAfter=ended?sessionEnd??(selection.record&&knownDate(selection.record.timestamp,now)?Date.parse(selection.record.timestamp):undefined):undefined;
 const practiceWindow=practiceAfter===undefined?'recorded' as const:'after-session' as const;
 return {
  ended,review:s.contestReviews?.[selection.id],contest:selection,
  observedAttempts:round.length,observedSolved:new Set(round.filter(a=>accepted({verdict:a.verdict.trim()})).map(a=>problemIdentity(a.problemUrl))).size,
  observedPracticeSolves:new Set(practice.filter(a=>accepted({verdict:a.verdict.trim()})&&Date.parse(a.timestamp)>=(practiceAfter??0)).map(a=>problemIdentity(a.problemUrl))).size,
  practiceWindow,selected:candidate,
  candidate:candidate?{id:candidate.problem.id,title:candidate.problem.title,attemptId:candidate.a.id,verdict:candidate.a.verdict,date:candidate.a.timestamp,
   check:candidate.check,hasStatement:Boolean(candidate.problem.statement?.trim()),hasSource:Boolean(candidate.a.codeKey)}:undefined,
 };
}

export function buildContestReview(s:Workspace,selection:ContestSelection,facts:ContestFacts|undefined,now=Date.now()){
 const {selected:_selected,...review}=contestObservation(s,selection,facts,now);
 return review;
}

export function contestCoachingContext(s:Workspace,selection:ContestSelection,facts:ContestFacts|undefined,input:ContestCoachingSelection,now=Date.now()){
 const {selected,candidate,observedAttempts,observedSolved,observedPracticeSolves,practiceWindow}=contestObservation(s,selection,facts,now);
 if(!selected||!candidate||candidate.attemptId!==input.attemptId)return;
 const evidence:ContestCoachingEvidence={
  title:selection.title.slice(0,200),session:selection.virtualStart===undefined?'official':'virtual',
  attempt:{id:candidate.attemptId,title:candidate.title.slice(0,200),verdict:candidate.verdict.slice(0,100),date:candidate.date},
  observedAttempts,observedSolved,observedPracticeSolves,practiceWindow,statement:selected.problem.statement?.trim().slice(0,6000)||undefined,
 };
 return {evidence,sourceKey:input.includeSource?selected.a.codeKey:undefined};
}

export function saveContestReview(s:Workspace,selection:ContestSelection,input:{expectedVersion:number;goal:string;reflection:string},now=new Date()){
 const previous=s.contestReviews?.[selection.id];
 if((previous?.version??0)!==input.expectedVersion)return 'conflict';
 if((previous?.goal??'')===input.goal&&(previous?.reflection??'')===input.reflection)return 'unchanged';
 if(!previous&&Object.keys(s.contestReviews||{}).length>=500)return 'limit';
 (s.contestReviews??={})[selection.id]={goal:input.goal,reflection:input.reflection,version:input.expectedVersion+1,updatedAt:now.toISOString()};
 return 'saved';
}
