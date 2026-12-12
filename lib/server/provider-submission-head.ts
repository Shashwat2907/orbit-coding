import {z} from 'zod';
import {participationFromAuthor} from '../domain/codeforces-participation.ts';
import {submissionTime,type CodingPlatform} from '../domain/profile.ts';
import type {Attempt} from '../domain/types.ts';

export type ProviderRequest=(url:string,options?:RequestInit)=>Promise<Response>;
export type SubmissionObservation=Pick<Attempt,'providerId'|'problemUrl'|'title'|'verdict'|'timestamp'|'language'|'runtime'|'memory'|'codeforcesParticipation'>;
export const codeforcesPageSize=100;
const leetcodePageSize=20;
const leetcodeRecent=`recentAcSubmissionList(username:$username,limit:${leetcodePageSize}) { id title titleSlug timestamp }`;
const positiveId=z.union([z.string().regex(/^\d+$/),z.number().int().positive()]);
const recent=z.array(z.object({id:positiveId,title:z.string().min(1).max(300),titleSlug:z.string().regex(/^[a-z0-9-]+$/),timestamp:positiveId})).max(leetcodePageSize);
const graphqlResult=z.object({
 data:z.record(z.string(),z.unknown()),
 errors:z.array(z.object({path:z.array(z.union([z.string(),z.number()])).optional()})).optional(),
});
export function leetcodeField(response:z.infer<typeof graphqlResult>,name:string){
 if(response.errors?.some(error=>!error.path?.length||error.path[0]===name))throw new Error('LeetCode could not return this field.');
 return response.data[name];
}
export async function leetcodeQuery(request:ProviderRequest,handle:string,query:string){
 const response=await request('https://leetcode.com/graphql',{method:'POST',headers:{'Content-Type':'application/json','User-Agent':'Orbit personal learning workspace'},body:JSON.stringify({query,variables:{username:handle}})});
 if(!response.ok)throw new Error('LeetCode could not return this data.');
 return graphqlResult.parse(await response.json());
}
export function leetcodeSubmissionQuery(includeSolves=false){
 const solves='matchedUser(username:$username) { submitStatsGlobal { acSubmissionNum { difficulty count } } }';
 return `query ($username: String!) { ${includeSolves?solves+' ':''}${leetcodeRecent} }`;
}
export function leetcodeSubmissions(response:z.infer<typeof graphqlResult>):SubmissionObservation[]{
 return recent.parse(leetcodeField(response,'recentAcSubmissionList')).map(a=>({
  providerId:String(a.id),problemUrl:`https://leetcode.com/problems/${a.titleSlug}/`,title:a.title,
  verdict:'Accepted',timestamp:submissionTime(Number(a.timestamp)),language:'Unknown',
 }));
}

type CodeforcesSubmission={id:number;creationTimeSeconds:number;author?:unknown;problem:{contestId:number;index:string;name:string;tags?:string[];rating?:number};verdict?:string;programmingLanguage:string;timeConsumedMillis?:number;memoryConsumedBytes?:number;source?:{code?:string};sourceCode?:string};
export function codeforcesRows(value:unknown,limit:number):Array<CodeforcesSubmission&{timestamp:string}>{
 if(!Array.isArray(value)||value.length>limit)throw new Error('Codeforces returned an invalid submission page. Saved history is retained.');
 for(const a of value)if(!a||!Number.isSafeInteger(a.id)||a.id<=0||!Number.isSafeInteger(a.creationTimeSeconds)||a.creationTimeSeconds<=0||!Number.isSafeInteger(a.problem?.contestId)||a.problem.contestId<=0||typeof a.problem.index!=='string'||!(/^[a-z0-9]+$/i.test(a.problem.index))||typeof a.problem.name!=='string'||typeof a.programmingLanguage!=='string')throw new Error('Codeforces returned an unsupported problem identity. Saved history is retained; coverage is incomplete.');
 for(let i=1;i<value.length;i++)if(value[i].id>=value[i-1].id)throw new Error('Codeforces submission order changed. History will be retried.');
 return value.map((a:CodeforcesSubmission)=>({...a,timestamp:submissionTime(a.creationTimeSeconds)}));
}
export async function codeforcesResult(request:ProviderRequest,url:string):Promise<unknown>{
 const response=await request(url);
 if(!response.ok)throw new Error('Codeforces could not return this data.');
 const body=await response.json() as {status?:unknown;result?:unknown}|null;
 if(body?.status!=='OK')throw new Error('Codeforces could not return this data. Check its availability and your account permissions.');
 return body.result;
}
export async function codeforcesStatusUrl(c:Record<string,string|undefined>,handle:string,from=1,count=codeforcesPageSize){
 const params=new URLSearchParams({handle,from:String(from),count:String(count)});
 if(c.CODEFORCES_API_KEY&&c.CODEFORCES_API_SECRET){
  params.set('includeSources','true');params.set('apiKey',c.CODEFORCES_API_KEY);params.set('time',String(Math.floor(Date.now()/1000)));params.sort();
  const prefix=Array.from(crypto.getRandomValues(new Uint8Array(6))).map(v=>String(v%10)).join('');
  const hash=await crypto.subtle.digest('SHA-512',new TextEncoder().encode(prefix+'/user.status?'+params.toString()+'#'+c.CODEFORCES_API_SECRET));
  params.set('apiSig',prefix+Array.from(new Uint8Array(hash)).map(b=>b.toString(16).padStart(2,'0')).join(''));
 }
 return 'https://codeforces.com/api/user.status?'+params;
}
export function codeforcesSubmission(a:CodeforcesSubmission&{timestamp:string}):SubmissionObservation{
 return {providerId:String(a.id),codeforcesParticipation:participationFromAuthor(a.problem.contestId,a.author),
  // Codeforces uses six-digit contest IDs for Gym/mashup problems.
  problemUrl:a.problem.contestId>=100000?`https://codeforces.com/gym/${a.problem.contestId}/problem/${a.problem.index}`:`https://codeforces.com/problemset/problem/${a.problem.contestId}/${a.problem.index}`,
  title:a.problem.name,verdict:a.verdict||'Pending',timestamp:a.timestamp,language:a.programmingLanguage,
  ...(typeof a.timeConsumedMillis==='number'?{runtime:a.timeConsumedMillis+' ms'}:{}),
  ...(typeof a.memoryConsumedBytes==='number'?{memory:Math.round(a.memoryConsumedBytes/1024)+' KB'}:{}),
 };
}
const boundedText=(max:number)=>z.string().min(1).max(max).refine(value=>!value.includes('\0'));
const publicCodeforcesFields=z.object({problem:z.object({name:boundedText(300),index:boundedText(30)}),programmingLanguage:boundedText(100),verdict:boundedText(100).nullish()});
const publicLeetcodeFields=z.object({providerId:z.string().regex(/^[1-9]\d{0,29}$/),problemUrl:boundedText(340),title:boundedText(300)});

function boundedResponse(request:ProviderRequest):ProviderRequest {
 return async (url,options)=>{
  const response=await request(url,{...options,redirect:'error'});
  if(!response.ok||!response.body)return response;
  const reader=response.body.getReader(),decoder=new TextDecoder();
  let bytes=0,body='';
  try{
   while(true){
    const {done,value}=await reader.read();if(done)break;
    bytes+=value.byteLength;
    if(bytes>1_000_000){await reader.cancel();throw new Error('Provider returned too much submission data.');}
    body+=decoder.decode(value,{stream:true});
   }
   return new Response(body+decoder.decode());
  }finally{reader.releaseLock();}
 };
}

export async function fetchSubmissionHead(provider:CodingPlatform,handle:string,request:ProviderRequest):Promise<SubmissionObservation[]>{
 const bounded=boundedResponse(request);
 if(provider==='leetcode'){
  const submissions=leetcodeSubmissions(await leetcodeQuery(bounded,handle,leetcodeSubmissionQuery()));
  const ids=new Map<string,SubmissionObservation>();
  for(const row of submissions){
   publicLeetcodeFields.parse(row);
   const previous=ids.get(row.providerId);
   if(previous&&(previous.problemUrl!==row.problemUrl||previous.timestamp!==row.timestamp||previous.title!==row.title))throw new Error('LeetCode returned conflicting submission data.');
   ids.set(row.providerId,row);
  }
  return submissions;
 }
 const response=await codeforcesResult(bounded,await codeforcesStatusUrl({},handle));
 return codeforcesRows(response,codeforcesPageSize).map(row=>{
  publicCodeforcesFields.parse(row);
  return codeforcesSubmission(row);
 });
}
