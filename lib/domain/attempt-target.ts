import type {Attempt,Insight} from './types.ts';
import {problemIdentity} from './problem-history.ts';

// A manual entry can carry a platform submission ID but an unrelated problem
// URL. Resolve only with corroborating platform metadata, never title-to-slug
// guessing. Keep the original entry and its code intact.
type AttemptIdentity=Pick<Attempt,'id'|'provider'|'providerId'|'title'|'timestamp'|'verdict'|'problemUrl'>;
export function attemptTarget<T extends AttemptIdentity>(original:T, peers:T[]){
 if(original.provider!=='manual')return {attempt:original};
 const title=(value:string)=>value.trim().replace(/\s+/g,' ').toLowerCase();
 const time=Date.parse(original.timestamp);
 if(!Number.isFinite(time))return {attempt:original};
 const matches=peers.filter(a=>a.provider!=='manual'&&a.providerId===original.providerId&&title(a.title)===title(original.title)&&Date.parse(a.timestamp)===time&&problemIdentity(a.problemUrl).startsWith(a.provider+':'));
 const identities=new Set(matches.map(a=>problemIdentity(a.problemUrl)));
 if(identities.size!==1||!matches.length||problemIdentity(matches[0].problemUrl)===problemIdentity(original.problemUrl))return {attempt:original};
 return {attempt:matches[0],associationWarning:'The manual entry had a conflicting problem link. Opened the matching platform submission, verified by submission ID, title and timestamp.'};
}

export function associatedInsights(insights:Insight[],attempts:Attempt[]){
 const conflicts=new Map<string,ReturnType<typeof attemptTarget>>();
 for(const attempt of attempts){if(attempt.provider!=='manual')continue;const target=attemptTarget(attempt,attempts);if(target.associationWarning)conflicts.set(attempt.id,target);}
 return insights.map(insight=>{
  const original=attempts.find(a=>insight.id==='analysis-'+a.id),target=original&&conflicts.get(original.id);
  if(!target)return insight;
  return {...insight,title:original.title+': source association conflict',kind:'risk' as const,body:'This manual record carries a different problem link from the platform submission with the same ID, title and timestamp. Its source analysis is not reliable evidence for that platform attempt.',action:'Open the matching platform submission and review its actual verdict and captured source.',uncertainty:'The manual entry, its original source and analysis remain preserved. The platform record identifies the destination; it does not verify that the manual code belongs to it.'};
 });
}
