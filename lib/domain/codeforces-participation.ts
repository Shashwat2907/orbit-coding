import type {Attempt,CodeforcesParticipation} from './types';
import {learningAttempt} from './learning-evidence.ts';
import {problemIdentity} from './problem-history.ts';

export const participationLabels={CONTESTANT:'Official',VIRTUAL:'Virtual',PRACTICE:'Practice',OUT_OF_COMPETITION:'Out of competition',MANAGER:'Manager',UNKNOWN:'Unclassified'} as const;
export type ParticipationKind=keyof typeof participationLabels;
export type ParticipationGroup={id:string;contestId:number;url:string;venue:'round'|'gym';type:ParticipationKind;ghost:boolean;startTimeSeconds?:number;firstAt:string;lastAt:string;submissions:number;solved:number;sessionKnown:boolean};
export type ParticipationHistory={version:1;groups:ParticipationGroup[];classifiedSubmissions:number;unclassifiedSubmissions:number;asOf:string};

/** Discard unsupported author data without rejecting an otherwise valid submission.
 * No participant type is inferred from verdicts, relative time, or rating history. */
export function participationFromAuthor(contestId:number,author:unknown):CodeforcesParticipation|undefined{
 if(!author||typeof author!=='object')return;
 const a=author as Record<string,unknown>;
 if(a.contestId!==undefined&&a.contestId!==contestId)return;
 if(typeof a.participantType!=='string'||!Object.hasOwn(participationLabels,a.participantType)||a.participantType==='UNKNOWN')return;
 const start=typeof a.startTimeSeconds==='number'&&Number.isSafeInteger(a.startTimeSeconds)&&a.startTimeSeconds>0&&a.startTimeSeconds<=8640000000000?a.startTimeSeconds:undefined;
 return {contestId,type:a.participantType as CodeforcesParticipation['type'],source:'codeforces-api',...(start?{startTimeSeconds:start}:{}),...(typeof a.ghost==='boolean'?{ghost:a.ghost}:{})};
}

function contestIdentity(url:string){
 const key=problemIdentity(url),match=/^codeforces:(\d+):[a-z0-9]+$/i.exec(key);
 return match?Number(match[1]):null;
}
/** Derive from all retained attempts before the public workspace's 200-row bound.
 * Gym is a venue, independent of official/virtual/practice participation. */
export function codeforcesParticipationHistory(attempts:Attempt[],asOf:string):ParticipationHistory{
 const groups=new Map<string,{row:ParticipationGroup;solved:Set<string>}>(),seen=new Set<string>();let classifiedSubmissions=0,unclassifiedSubmissions=0;
 for(const a of attempts){
  if(a.provider!=='codeforces'||!learningAttempt(a)||seen.has(a.providerId))continue;
  seen.add(a.providerId);const contestId=contestIdentity(a.problemUrl);if(!contestId||!Number.isSafeInteger(contestId)||!Number.isFinite(Date.parse(a.timestamp)))continue;
  const saved=a.codeforcesParticipation,known=saved?.source==='codeforces-api'&&saved.contestId===contestId?participationFromAuthor(contestId,{participantType:saved.type,startTimeSeconds:saved.startTimeSeconds,ghost:saved.ghost}):undefined;
  const type=known?.type||'UNKNOWN',ghost=known?.ghost===true,start=type==='VIRTUAL'?known?.startTimeSeconds:undefined;
  if(known)classifiedSubmissions++;else unclassifiedSubmissions++;
  const id=[contestId,type,ghost?'ghost':'live',start||'unknown'].join(':');
  let entry=groups.get(id);
  if(!entry){entry={row:{id,contestId,url:`https://codeforces.com/${contestId>=100000?'gym':'contest'}/${contestId}`,venue:contestId>=100000?'gym':'round',type,ghost,...(start?{startTimeSeconds:start}:{}),firstAt:a.timestamp,lastAt:a.timestamp,submissions:0,solved:0,sessionKnown:type!=='VIRTUAL'||!!start},solved:new Set()};groups.set(id,entry);}
  const row=entry.row;row.submissions++;if(a.timestamp<row.firstAt)row.firstAt=a.timestamp;if(a.timestamp>row.lastAt)row.lastAt=a.timestamp;
  if(a.verdict==='OK'||a.verdict==='Accepted')entry.solved.add(problemIdentity(a.problemUrl));row.solved=entry.solved.size;
 }
 return {version:1,groups:[...groups.values()].map(e=>e.row).sort((a,b)=>b.lastAt.localeCompare(a.lastAt)||a.id.localeCompare(b.id)),classifiedSubmissions,unclassifiedSubmissions,asOf};
}
