import {z} from 'zod';
import type {Workspace,Connection} from '../domain/types';
import {newestSubmissionTime,providerProfile,recordSubmissionCheck} from '../domain/profile';
import {applyLeetcodeProfile,leetcodeSolves} from '../domain/leetcode-profile';
import {capture} from './capture';
import {leetcodeField as field,leetcodeQuery,leetcodeSubmissionQuery,leetcodeSubmissions,type ProviderRequest} from './provider-submission-head';
export async function refreshLeetcode(s:Workspace,owner:string,c:Connection,handle:string,request:ProviderRequest){
 const at=new Date().toISOString(),observe={source:'public' as const,at};
 const query=(query:string)=>leetcodeQuery(request,handle,query);
 const [solves,contests,calendar]=await Promise.allSettled([
  query(leetcodeSubmissionQuery(true)),
  query('query ($username: String!) { userContestRanking(username:$username) { attendedContestsCount rating globalRanking totalParticipants topPercentage } userContestRankingHistory(username:$username) { attended rating ranking problemsSolved totalProblems finishTimeInSeconds contest { title titleSlug startTime } } }'),
  query('query ($username: String!) { matchedUser(username:$username) { userCalendar { submissionCalendar } } }'),
 ]);
 const issues:string[]=[];let successes=0;
 try{
  if(solves.status==='rejected')throw Error();
  const matched=z.object({submitStatsGlobal:z.object({acSubmissionNum:leetcodeSolves})}).parse(field(solves.value,'matchedUser'));
  applyLeetcodeProfile(c,{solves:matched.submitStatsGlobal.acSubmissionNum},observe);successes++;
 }catch{
  const profileError='Solved counts could not refresh. Saved totals are retained.';
  c.data={...providerProfile(c),profileError};
  issues.push(profileError);
 }
 let returned:number|undefined,savedAt:string|undefined;
 let headSucceeded=false;
 try{
  if(solves.status==='rejected')throw Error();
  const list=leetcodeSubmissions(solves.value);
  returned=list.length;
  for(const a of list){
   await capture(s,owner,{provider:'leetcode',...a});
   savedAt=newestSubmissionTime(savedAt,a.timestamp);
  }
  c.data={...providerProfile(c),recentSubmissionCount:returned};
  headSucceeded=true;successes++;
 }catch{issues.push('Recent submissions could not fully refresh; saved attempts are retained.');}
 recordSubmissionCheck(c,handle,{outcome:headSucceeded?'complete':returned===undefined?'failed':'partial',returned,headSucceeded,savedAt});
 try{
  if(contests.status==='rejected')throw Error();
  const history=field(contests.value,'userContestRankingHistory');if(!Array.isArray(history))throw Error();
  applyLeetcodeProfile(c,{history,ranking:field(contests.value,'userContestRanking')},observe);successes++;
 }catch{c.data={...providerProfile(c),contestError:'LeetCode contest refresh failed. Previously fetched entries are retained.'};issues.push('Contest history needs a later refresh.');}
 try{
  if(calendar.status==='rejected')throw Error();const raw=z.object({userCalendar:z.object({submissionCalendar:z.string()})}).parse(field(calendar.value,'matchedUser')).userCalendar.submissionCalendar;
  applyLeetcodeProfile(c,{calendar:raw},observe);successes++;
 }catch{c.data={...providerProfile(c),calendarError:'LeetCode calendar refresh failed. Saved daily activity is retained.'};issues.push('Daily calendar needs a later refresh.');}
 c.status=successes?'partial':'error';c.message=issues.length?issues.join(' '):'Public solved counts, contest entries and daily activity refreshed. Unranked entries remain distinct; failed attempts, source and replay require extension capture.';
 return c;
}
