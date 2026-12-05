import {z} from 'zod';
import type {Problem,Workspace} from '../domain/types.ts';
import {platformProblem,applyPlatformMetadata,type PlatformMetadata} from '../domain/problem-metadata.ts';
import {providerRequest} from './provider-http.ts';
const tags=z.array(z.string().min(1).max(100)).max(100);
const lc=z.object({data:z.object({question:z.object({title:z.string().min(1),difficulty:z.enum(['Easy','Medium','Hard']),topicTags:z.array(z.object({name:z.string().min(1).max(100)})).max(100)})})});
const cf=z.object({status:z.literal('OK'),result:z.object({problems:z.array(z.object({contestId:z.number().int().optional(),index:z.string(),name:z.string().min(1),tags:tags.optional(),rating:z.number().int().nonnegative().optional()}))})});
const cache=new Map<string,{until:number;value:Promise<PlatformMetadata>}>();
export async function fetchProblemMetadata(url:string):Promise<PlatformMetadata>{
 const link=platformProblem(url),key=link.provider+':'+(link.provider==='codeforces'?(link.url.includes('/gym/')?'gym:'+link.contestId:'problemset'):link.key),saved=cache.get(key);if(saved&&saved.until>Date.now())return pick(await saved.value,link);
 // Public platform metadata only. Never fetch a URL or credentials supplied by a page.
 const value=(async()=>{
  const signal=AbortSignal.timeout(5000);
  if(link.provider==='leetcode'){
   const r=await providerRequest('https://leetcode.com/graphql',{method:'POST',redirect:'error',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({query:'query OrbitProblemMetadata($slug: String!) { question(titleSlug: $slug) { title difficulty topicTags { name } } }',variables:{slug:link.key}})});
   const data=lc.parse(await r.json()).data.question;return {title:data.title,tags:data.topicTags.map(t=>t.name),difficulty:data.difficulty};
  }
  const endpoint=link.url.includes('/gym/')?'https://codeforces.com/api/contest.standings?'+new URLSearchParams({contestId:link.contestId!}):'https://codeforces.com/api/problemset.problems';
  const r=await providerRequest(endpoint,{redirect:'error',signal});
  const data=cf.parse(await r.json());return {title:'',tags:[],problems:data.result.problems};
 })();
 if(cache.size>=100)cache.delete(cache.keys().next().value!);cache.set(key,{until:Date.now()+3600000,value});
 try{return pick(await value,link);}catch{cache.delete(key);throw new Error('Platform topics are temporarily unavailable. You can add your own topics and retry later.');}
}
// Cache the public problem catalog once, then match both contest and index. Gym
// standings have their own contest cache because they are absent from that catalog.
function pick(value:PlatformMetadata&{problems?:z.infer<typeof cf>['result']['problems']},link:ReturnType<typeof platformProblem>):PlatformMetadata{
 if(link.provider==='leetcode')return value;
 const p=value.problems?.find(p=>p.index.toUpperCase()===link.index&&(link.url.includes('/gym/')||String(p.contestId)===link.contestId));if(!p)throw new Error('Problem metadata was not returned.');
 return {title:p.name,tags:p.tags||[],rating:p.rating};
}
export async function refreshMetadata(problems:Problem[],options:{limit?:number;signal?:AbortSignal;now?:number;fetcher?:(url:string)=>Promise<PlatformMetadata>}={}){
 const now=options.now??Date.now(),fetcher=options.fetcher||fetchProblemMetadata;
 const due=problems.filter(p=>{try{platformProblem(p.url);return !p.platformMetadata||Date.parse(p.platformMetadata.nextAt)<=now;}catch{return false;}}).sort((a,b)=>(b.trackedAt||b.lastSolved||'').localeCompare(a.trackedAt||a.lastSolved||''));
 let updated=0;
 for(const p of due.slice(0,options.limit??3)){
  options.signal?.throwIfAborted();
  try{const metadata=await fetcher(p.url);options.signal?.throwIfAborted();applyPlatformMetadata(p,metadata,new Date(now).toISOString());updated++;}
  catch{options.signal?.throwIfAborted();const failures=(p.platformMetadata?.failures||0)+1;p.platformMetadata={status:'unavailable',checkedAt:new Date(now).toISOString(),nextAt:new Date(now+Math.min(6*3600000,20*60000*2**Math.min(failures-1,5))).toISOString(),failures,error:'Platform topics unavailable. Your own topics and notes are preserved.'};}
 }
 return {updated,remaining:due.length-Math.min(due.length,options.limit??3)};
}
export async function refreshWorkspaceMetadata(s:Workspace,signal?:AbortSignal){return refreshMetadata(s.problems,{signal,limit:3});}
