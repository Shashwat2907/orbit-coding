import type {Attempt,Connection,SubmissionCheck} from './types';
import type {ParticipationHistory} from './codeforces-participation';
import type {LeetcodeObservation,LeetcodeProfilePart} from './leetcode-profile';
export type CodingPlatform='leetcode'|'codeforces';
export type ContestRecord={id:string;provider:CodingPlatform;title:string;url?:string;timestamp:string;rating:number|null;previousRating?:number|null;rank:number|null;solved?:number|null;total?:number|null;finishSeconds?:number|null};
export type CodeforcesCursor={handle:string;headId:number;boundaryId:number;boundaryOffset:number;completedAt?:string};
export type ProviderProfile={leetcodeObserved?:Partial<Record<LeetcodeProfilePart,LeetcodeObservation>>;leetcodeRankingStatus?:'ranked'|'unranked';codeforcesParticipation?:ParticipationHistory;codeforcesHistory?:CodeforcesCursor;submissionCoverage?:string;submissionError?:string;browserObservedAt?:string;solvesComplete?:boolean;recentSubmissionCount?:number;contests?:ContestRecord[];contestCoverage?:string;profileError?:string;contestError?:string;calendar?:Record<string,number>;calendarCoverage?:string;calendarError?:string};
export type ProfileRecent = Pick<Attempt,'id'|'title'|'provider'|'problemUrl'|'timestamp'|'verdict'>;
export function providerProfile(connection?:Pick<Connection,'data'>):ProviderProfile {
 const d=connection?.data;if(!d||typeof d!=='object')return {};
 return d as ProviderProfile;
}
export function submissionCheckFor(connection:Pick<Connection,'submissionCheck'>,handle:string|undefined){
 const check=connection.submissionCheck;
 return handle&&check?.handle===handle.toLowerCase()?check:undefined;
}
export function recordSubmissionCheck(connection:Pick<Connection,'submissionCheck'>,handle:string,result:{
 outcome:SubmissionCheck['outcome'];returned?:number;headSucceeded?:boolean;savedAt?:string;history?:SubmissionCheck['history'];
}){
 const previous=submissionCheckFor(connection,handle),checkedAt=new Date().toISOString();
 const lastHeadSuccessAt=result.headSucceeded?checkedAt:previous?.lastHeadSuccessAt;
 const latestSavedSubmissionAt=newestSubmissionTime(previous?.latestSavedSubmissionAt,result.savedAt);
 const history=result.history??previous?.history;
 connection.submissionCheck={
  handle:handle.toLowerCase(),checkedAt,outcome:result.outcome,
  ...(result.returned!==undefined?{returned:result.returned}:{}),
  ...(result.outcome==='partial'&&!result.headSucceeded?{headIncomplete:true}:{}),
  ...(lastHeadSuccessAt?{lastHeadSuccessAt}:{}),
  ...(latestSavedSubmissionAt?{latestSavedSubmissionAt}:{}),
  ...(history?{history}:{}),
 };
}
export function newestSubmissionTime(previous:string|undefined,next:string|undefined){
 if(!next)return previous;
 const before=Date.parse(previous??'');
 return !Number.isFinite(before)||Date.parse(next)>before?next:previous;
}
export function submissionTime(seconds:number){
 const time=new Date(seconds*1000);
 if(!Number.isSafeInteger(seconds)||seconds<=0||!Number.isFinite(time.getTime()))throw new Error('Invalid submission time.');
 return time.toISOString();
}
const finite=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>0?n:null;
type LeetcodeContestEntry={
 attended:boolean;contest:{startTime:number;title:string;titleSlug?:string};
 rating?:number|null;ranking?:number|null;problemsSolved?:number|null;totalProblems?:number|null;finishTimeInSeconds?:number|null;
};
export function leetcodeContests(history:LeetcodeContestEntry[]):ContestRecord[]{
 return history.filter(c=>c.attended&&c.contest&&Number.isFinite(c.contest.startTime)).map(c=>({id:'leetcode:'+c.contest.startTime,provider:'leetcode',title:String(c.contest.title),url:c.contest.titleSlug?'https://leetcode.com/contest/'+encodeURIComponent(c.contest.titleSlug)+'/':undefined,timestamp:new Date(c.contest.startTime*1000).toISOString(),rating:finite(c.rating),rank:finite(c.ranking),solved:typeof c.problemsSolved==='number'?c.problemsSolved:null,total:finite(c.totalProblems),finishSeconds:finite(c.finishTimeInSeconds)}));
}
type RatingChange={contestId:number;contestName:string;ratingUpdateTimeSeconds:number;newRating:number;oldRating:number;rank:number};
export function codeforcesContests(history:RatingChange[]):ContestRecord[]{
 return history.filter(c=>Number.isSafeInteger(c.contestId)&&c.contestId>0&&typeof c.contestName==='string'&&Number.isFinite(c.ratingUpdateTimeSeconds)&&c.ratingUpdateTimeSeconds>0).map(c=>({id:'codeforces:'+c.contestId,provider:'codeforces',title:String(c.contestName),url:'https://codeforces.com/contest/'+encodeURIComponent(c.contestId),timestamp:new Date(c.ratingUpdateTimeSeconds*1000).toISOString(),rating:typeof c.newRating==='number'&&Number.isFinite(c.newRating)?c.newRating:null,previousRating:typeof c.oldRating==='number'&&Number.isFinite(c.oldRating)?c.oldRating:null,rank:finite(c.rank)}));
}
export function submissionCalendar(raw:string):Record<string,number>{
 const entries=JSON.parse(raw);const days:Record<string,number>={};
 for(const [epoch,count] of Object.entries(entries)){const time=Number(epoch)*1000;if(Number.isFinite(time)&&Number.isSafeInteger(count)&&Number(count)>0){const day=new Date(time).toISOString().slice(0,10);days[day]=(days[day]||0)+Number(count);}}
 return days;
}
// Provider daily totals include the imported AC entries. Summing those two
// sources would double-count, so use their maximum for each platform/day.
export function mergedActivity(captured:Record<string,Record<string,number>>,reported:Record<string,Record<string,number>>,provider:string){
 const result:Record<string,number>={};for(const p of provider==='all'?['leetcode','codeforces']:[provider])for(const d of new Set([...Object.keys(captured[p]||{}),...Object.keys(reported[p]||{})]))result[d]=(result[d]||0)+Math.max(captured[p]?.[d]||0,reported[p]?.[d]||0);return result;
}
export function activityMetrics(activity:Record<string,number>,days:string[]){
 let submissions=0,activeDays=0,longestStreak=0,streak=0;for(const day of days){const count=activity[day]||0;submissions+=count;if(count>0){activeDays++;streak++;longestStreak=Math.max(streak,longestStreak);}else streak=0;}return {submissions,activeDays,longestStreak};
}
// Preserve raw provider ratings, but do not portray an unranked/hidden-rank
// LeetCode history entry as verified competitive performance.
export function rankedRating(record:ContestRecord){return record.provider==='leetcode'&&record.rank===null?null:record.rating;}
