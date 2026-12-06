import type {Connection,SubmissionCheck,Workspace} from '../domain/types';
import {codeforcesContests,newestSubmissionTime,providerProfile,recordSubmissionCheck,submissionTime,type CodeforcesCursor} from '../domain/profile';
import {problemIdentity} from '../domain/problem-history';
import {learningAttempt} from '../domain/learning-evidence';
import {codeforcesParticipationHistory,participationFromAuthor} from '../domain/codeforces-participation';
import {capture} from './capture';

type Request=(url:string)=>Promise<Response>;
type Submission={id:number;creationTimeSeconds:number;author?:unknown;problem:{contestId:number;index:string;name:string;tags?:string[];rating?:number};verdict?:string;programmingLanguage:string;timeConsumedMillis?:number;memoryConsumedBytes?:number;source?:{code?:string};sourceCode?:string};
const pageSize=100;
function rows(value:unknown,limit:number):Array<Submission&{timestamp:string}>{
 if(!Array.isArray(value)||value.length>limit)throw new Error('Codeforces returned an invalid submission page. Saved history is retained.');
 for(const a of value)if(!a||!Number.isSafeInteger(a.id)||a.id<=0||!Number.isSafeInteger(a.creationTimeSeconds)||a.creationTimeSeconds<=0||!Number.isSafeInteger(a.problem?.contestId)||a.problem.contestId<=0||typeof a.problem.index!=='string'||!(/^[a-z0-9]+$/i.test(a.problem.index))||typeof a.problem.name!=='string'||typeof a.programmingLanguage!=='string')throw new Error('Codeforces returned an unsupported problem identity. Saved history is retained; coverage is incomplete.');
 for(let i=1;i<value.length;i++)if(value[i].id>=value[i-1].id)throw new Error('Codeforces submission order changed. History will be retried.');
 return value.map((a:Submission)=>({...a,timestamp:submissionTime(a.creationTimeSeconds)}));
}
async function result(request:Request,url:string):Promise<unknown>{
 const response=await request(url);
 if(!response.ok)throw new Error('Codeforces could not return this data.');
 const body=await response.json() as {status?:unknown;result?:unknown}|null;
 if(body?.status!=='OK')throw new Error('Codeforces could not return this data. Check its availability and your account permissions.');
 return body.result;
}
export async function codeforcesStatusUrl(c:Record<string,string|undefined>,handle:string,from=1,count=pageSize){
 const params=new URLSearchParams({handle,from:String(from),count:String(count)});
 if(c.CODEFORCES_API_KEY&&c.CODEFORCES_API_SECRET){
  params.set('includeSources','true');params.set('apiKey',c.CODEFORCES_API_KEY);params.set('time',String(Math.floor(Date.now()/1000)));params.sort();
  const prefix=Array.from(crypto.getRandomValues(new Uint8Array(6))).map(v=>String(v%10)).join('');
  const hash=await crypto.subtle.digest('SHA-512',new TextEncoder().encode(prefix+'/user.status?'+params.toString()+'#'+c.CODEFORCES_API_SECRET));
  params.set('apiSig',prefix+Array.from(new Uint8Array(hash)).map(b=>b.toString(16).padStart(2,'0')).join(''));
 }
 return 'https://codeforces.com/api/user.status?'+params;
}

/** Always refresh the head; import one older page per pass. Both anchors must
 * survive pagination shifts before advancing. A completed sweep restarts so old
 * rejudges are eventually revisited. No page limit is portrayed as lifetime data. */
export async function refreshCodeforces(s:Workspace,owner:string,connection:Connection,handle:string,c:Record<string,string|undefined>,request:Request){
 const previous=providerProfile(connection),saved=previous.codeforcesHistory;
 const valid=saved?.handle===handle.toLowerCase()&&Number.isSafeInteger(saved.headId)&&Number.isSafeInteger(saved.boundaryId)&&Number.isSafeInteger(saved.boundaryOffset)&&saved.boundaryOffset>=pageSize;
 const cursor=valid?saved:undefined;
 const [info,rating,head]=await Promise.allSettled([
  result(request,'https://codeforces.com/api/user.info?handles='+encodeURIComponent(handle)),
  result(request,'https://codeforces.com/api/user.rating?handle='+encodeURIComponent(handle)),
  codeforcesStatusUrl(c,handle).then(url=>result(request,url)).then(value=>rows(value,pageSize)),
 ]);
 const issues:string[]=[];
 connection.stats={...connection.stats};
 connection.data={...previous};const data=providerProfile(connection);
 if(info.status==='fulfilled'&&Array.isArray(info.value)&&info.value[0]&&typeof info.value[0]==='object'){
  const user=info.value[0];Object.assign(connection.stats,{rating:user.rating??'Unrated',maxRating:user.maxRating??'Unrated',rank:user.rank??'Unrated'});
  delete data.profileError;
  connection.profileUpdatedAt=new Date().toISOString();
 }else{
  data.profileError='Profile refresh failed. Previous rating is retained.';
  issues.push(data.profileError);
 }
 try{
  if(rating.status!=='fulfilled'||!Array.isArray(rating.value))throw new Error('Invalid Codeforces rating history.');
  data.contests=codeforcesContests(rating.value);delete data.contestError;
  data.contestCoverage='Rated Codeforces contests from rating history. Dates are rating update dates; virtual, practice and unrated participation are excluded.';
  connection.stats.contests=data.contests.length;
  connection.profileUpdatedAt=new Date().toISOString();
 }catch{data.contestError='Codeforces rating history refresh failed. Previous contests are retained.';issues.push(data.contestError);}
 let headSucceeded=false,savedAt:string|undefined,history:SubmissionCheck['history'];
 if(head.status==='fulfilled'){
  const latest=head.value;
  let next:CodeforcesCursor={handle:handle.toLowerCase(),headId:latest[0]?.id||0,boundaryId:latest.at(-1)?.id||0,boundaryOffset:latest.length,...(cursor?.completedAt?{completedAt:cursor.completedAt}:{})};
  const consume=async(page:typeof latest)=>{
   for(const a of page){
    await capture(s,owner,{
    provider:'codeforces',providerId:String(a.id),
    codeforcesParticipation:participationFromAuthor(a.problem.contestId,a.author),
    // Codeforces uses six-digit contest IDs for Gym/mashup problems.
    problemUrl:a.problem.contestId>=100000?`https://codeforces.com/gym/${a.problem.contestId}/problem/${a.problem.index}`:`https://codeforces.com/problemset/problem/${a.problem.contestId}/${a.problem.index}`,
    title:a.problem.name,verdict:a.verdict||'Pending',timestamp:a.timestamp,language:a.programmingLanguage,
    ...(typeof a.timeConsumedMillis==='number'?{runtime:a.timeConsumedMillis+' ms'}:{}),
    ...(typeof a.memoryConsumedBytes==='number'?{memory:Math.round(a.memoryConsumedBytes/1024)+' KB'}:{}),
    code:a.source?.code||a.sourceCode||undefined,platformTags:a.problem.tags,platformRating:a.problem.rating,
    });
    savedAt=newestSubmissionTime(savedAt,a.timestamp);
   }
  };
  try{
   await consume(latest);
   headSucceeded=true;
  }catch{
   data.submissionError='Recent submissions could not fully save. Saved attempts and history progress are retained.';
   issues.push(data.submissionError);
  }
  let finished=headSucceeded&&latest.length<pageSize;
  if(headSucceeded&&!finished){
   const shift=cursor?latest.findIndex(a=>a.id===cursor.headId):-1;
   if(cursor&&shift<0)delete next.completedAt;
   const from=cursor&&shift>=0?cursor.boundaryOffset+shift:pageSize;
   const boundary=cursor&&shift>=0?cursor.boundaryId:latest.at(-1)!.id;
   try{
    const page=rows(await result(request,await codeforcesStatusUrl(c,handle,from,pageSize+1)),pageSize+1);
    if(page[0]?.id!==boundary){
     history='interrupted';delete next.completedAt;issues.push('Submission history moved during pagination; older history will restart on the next pass.');
    }else{
     await consume(page.slice(1));finished=page.length<pageSize+1;
     next={...next,boundaryId:page.at(-1)!.id,boundaryOffset:from+page.length-1};
    }
   }catch{history='interrupted';issues.push('Older submission refresh failed; captured progress is retained and backfill will retry.');
    // Keep the old boundary adjusted to this head, rather than starting over
    // after a transient failure. A missing head anchor safely restarts at 100.
    next={...next,boundaryId:boundary,boundaryOffset:from};
   }
  }
  if(headSucceeded){
   if(finished){next.completedAt=new Date().toISOString();next.boundaryOffset=pageSize;next.boundaryId=latest.at(-1)?.id||0;}
   history??=next.completedAt?'traversed':'walking';
   data.codeforcesHistory=next;data.solvesComplete=!!next.completedAt;
   data.submissionCoverage=history==='traversed'?'All submissions exposed by user.status have been traversed. Private or unavailable activity and local editor time are not inferred.':`Recent submissions refreshed; older history is being revisited ${next.boundaryOffset} entries into the API history.`;
   delete data.submissionError;
  }
 }else{data.submissionError='Codeforces submission refresh failed. Saved attempts and coverage are retained.';issues.push(data.submissionError);}
 recordSubmissionCheck(connection,handle,{
  outcome:head.status==='rejected'?'failed':headSucceeded&&history!=='interrupted'?'complete':'partial',
  returned:head.status==='fulfilled'?head.value.length:undefined,headSucceeded,savedAt,history,
 });
 const captured=s.attempts.filter(a=>a.provider==='codeforces'&&learningAttempt(a));
 data.codeforcesParticipation=codeforcesParticipationHistory(captured,new Date().toISOString());
 connection.stats.solved=new Set(captured.filter(a=>a.verdict==='OK'||a.verdict==='Accepted').map(a=>problemIdentity(a.problemUrl))).size;
 data.recentSubmissionCount=captured.length;
 connection.status=headSucceeded?'partial':'error';
 connection.message=[`${captured.length} captured submissions.`,data.submissionCoverage,'Source code requires your own authenticated API access or extension capture. Replay and active time require the extension.',...issues].filter(Boolean).join(' ');
 return connection;
}
