import {z} from 'zod';
import type {Workspace,Connection} from '../domain/types';
import {providerProfile} from '../domain/profile';
import {applyLeetcodeProfile,leetcodeSolves} from '../domain/leetcode-profile';
import {capture} from './capture';
type Request=(url:string,options?:RequestInit)=>Promise<Response>;
const recent=z.array(z.object({id:z.union([z.string().regex(/^\d+$/),z.number().int().positive()]),title:z.string().min(1).max(300),titleSlug:z.string().regex(/^[a-z0-9-]+$/),timestamp:z.union([z.string().regex(/^\d+$/),z.number().int().positive()])})).max(20);
export async function refreshLeetcode(s:Workspace,owner:string,c:Connection,handle:string,request:Request){
 const at=new Date().toISOString(),observe={source:'public' as const,at};
 async function query(query:string){const r=await request('https://leetcode.com/graphql',{method:'POST',headers:{'Content-Type':'application/json','User-Agent':'Orbit personal learning workspace'},body:JSON.stringify({query,variables:{username:handle}})});return z.object({data:z.record(z.string(),z.unknown())}).parse(await r.json()).data;}
 const [solves,contests,calendar]=await Promise.allSettled([
  query('query ($username: String!) { matchedUser(username:$username) { submitStatsGlobal { acSubmissionNum { difficulty count } } } recentAcSubmissionList(username:$username,limit:20) { id title titleSlug timestamp } }'),
  query('query ($username: String!) { userContestRanking(username:$username) { attendedContestsCount rating globalRanking totalParticipants topPercentage } userContestRankingHistory(username:$username) { attended rating ranking problemsSolved totalProblems finishTimeInSeconds contest { title titleSlug startTime } } }'),
  query('query ($username: String!) { matchedUser(username:$username) { userCalendar { submissionCalendar } } }'),
 ]);
 const issues:string[]=[];let successes=0;
 try{
  if(solves.status==='rejected')throw Error();const d=solves.value;
  const matched=z.object({submitStatsGlobal:z.object({acSubmissionNum:leetcodeSolves})}).parse(d.matchedUser);
  applyLeetcodeProfile(c,{solves:matched.submitStatsGlobal.acSubmissionNum},observe);successes++;
  const list=recent.parse(d.recentAcSubmissionList);
  for(const a of list){const timestamp=new Date(Number(a.timestamp)*1000);if(!Number.isFinite(timestamp.getTime()))continue;await capture(s,owner,{provider:'leetcode',providerId:String(a.id),problemUrl:`https://leetcode.com/problems/${a.titleSlug}/`,title:a.title,verdict:'Accepted',timestamp:timestamp.toISOString(),language:'Unknown'});}
  c.data={...providerProfile(c),recentSubmissionCount:list.length};
 }catch{issues.push('Solved counts or recent submissions could not refresh; saved activity is retained.');}
 try{
  if(contests.status==='rejected')throw Error();const d=contests.value;if(!Array.isArray(d.userContestRankingHistory))throw Error();
  applyLeetcodeProfile(c,{history:d.userContestRankingHistory,ranking:d.userContestRanking},observe);successes++;
 }catch{c.data={...providerProfile(c),contestError:'LeetCode contest refresh failed. Previously fetched entries are retained.'};issues.push('Contest history needs a later refresh.');}
 try{
  if(calendar.status==='rejected')throw Error();const raw=z.object({userCalendar:z.object({submissionCalendar:z.string()})}).parse(calendar.value.matchedUser).userCalendar.submissionCalendar;
  applyLeetcodeProfile(c,{calendar:raw},observe);successes++;
 }catch{c.data={...providerProfile(c),calendarError:'LeetCode calendar refresh failed. Saved daily activity is retained.'};issues.push('Daily calendar needs a later refresh.');}
 c.status=successes?'partial':'error';c.message=issues.length?issues.join(' '):'Public solved counts, contest entries and daily activity refreshed. Unranked entries remain distinct; failed attempts, source and replay require extension capture.';
 return c;
}
