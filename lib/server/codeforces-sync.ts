import type {Connection,SubmissionCheck,Workspace} from '../domain/types';
import {codeforcesContests,newestSubmissionTime,providerProfile,recordSubmissionCheck,type CodeforcesCursor} from '../domain/profile';
import {problemIdentity} from '../domain/problem-history';
import {learningAttempt} from '../domain/learning-evidence';
import {codeforcesParticipationHistory} from '../domain/codeforces-participation';
import {capture} from './capture';
import {codeforcesPageSize as pageSize,codeforcesResult as result,codeforcesRows as rows,codeforcesStatusUrl,codeforcesSubmission,type ProviderRequest} from './provider-submission-head';
export {codeforcesStatusUrl};

/** Always refresh the head; import one older page per pass. Both anchors must
 * survive pagination shifts before advancing. A completed sweep restarts so old
 * rejudges are eventually revisited. No page limit is portrayed as lifetime data. */
export async function refreshCodeforces(s:Workspace,owner:string,connection:Connection,handle:string,c:Record<string,string|undefined>,request:ProviderRequest){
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
    provider:'codeforces',...codeforcesSubmission(a),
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
