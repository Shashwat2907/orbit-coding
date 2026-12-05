import type {Problem,Workspace} from './types.ts';
import {problemIdentity} from './problem-history.ts';
export type PlatformMetadata={title:string;tags:string[];difficulty?:string;rating?:number};
export function topicLabels(values:string[]){const result:string[]=[];for(const raw of values){const value=raw.trim().replace(/\s+/g,' ').slice(0,60);if(value&&!result.some(v=>v.toLowerCase()===value.toLowerCase()))result.push(value);}return result.slice(0,30);}
export function problemTopics(problem:Problem){return topicLabels([...(problem.platformTags||[]),...(problem.topic||'').split(',').filter(Boolean),...(problem.personalTopics||[])]);}
export function platformProblem(value:string){
 const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port)throw new Error('Use a secure LeetCode or Codeforces problem link.');
 const host=u.hostname.replace(/^www\./,'');
 const lc=u.pathname.match(/^\/problems\/([a-z0-9-]+)(?:\/|$)/i);
 if(host==='leetcode.com'&&lc)return {provider:'leetcode' as const,key:lc[1].toLowerCase(),url:'https://leetcode.com/problems/'+lc[1].toLowerCase()+'/'};
 const cf=u.pathname.match(/^\/(contest|gym)\/(\d+)\/problem\/([a-z0-9]+)(?:\/|$)/i)||u.pathname.match(/^\/(problemset)\/problem\/(\d+)\/([a-z0-9]+)(?:\/|$)/i);
 if(host==='codeforces.com'&&cf)return {provider:'codeforces' as const,key:cf[2]+':'+cf[3].toUpperCase(),contestId:cf[2],index:cf[3].toUpperCase(),url:cf[1].toLowerCase()==='gym'?`https://codeforces.com/gym/${cf[2]}/problem/${cf[3].toUpperCase()}`:`https://codeforces.com/problemset/problem/${cf[2]}/${cf[3].toUpperCase()}`};
 throw new Error('Paste a LeetCode or Codeforces problem link, rather than a profile or submission link.');
}
export function applyPlatformMetadata(problem:Problem,data:PlatformMetadata,at=new Date().toISOString()){
 problem.platformTags=topicLabels(data.tags);if(data.difficulty)problem.platformDifficulty=data.difficulty;if(data.rating!==undefined)problem.platformRating=data.rating;
 problem.platformMetadata={status:'ready',checkedAt:at,nextAt:new Date(Date.parse(at)+7*86400000).toISOString(),failures:0};
}
export function updatePersonalTopics(problem:Problem,topics:string[],expected:string[]){
 if(JSON.stringify(problem.personalTopics||[])!==JSON.stringify(expected))throw new Error('Your topics changed on another device. Your draft is preserved.');
 problem.personalTopics=topicLabels(topics);
}
export function addTrackedProblem(s:Pick<Workspace,'problems'>,input:{url:string;title?:string;notes?:string;personalTopics?:string[]},metadata:PlatformMetadata|null,at=new Date().toISOString()){
 const link=platformProblem(input.url),existing=s.problems.find(p=>problemIdentity(p.url)===problemIdentity(link.url));
 if(existing)return {problem:existing,created:false};
 const fallback=link.provider==='leetcode'?link.key.replaceAll('-',' '):link.key.replace(':',' ');
 const problem:Problem={id:crypto.randomUUID(),title:input.title?.trim()||metadata?.title||fallback,url:link.url,difficulty:'Unknown',topic:'',personalTopics:topicLabels(input.personalTopics||[]),pattern:'',assistance:'Unknown',notes:input.notes||'',lastSolved:'',submissionUrl:'',timeReported:'',source:'Added to tracker',revision:'No',sourceRow:0,trackedAt:at};
 if(metadata)applyPlatformMetadata(problem,metadata,at);s.problems.push(problem);return {problem,created:true};
}
