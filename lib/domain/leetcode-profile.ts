import {z} from 'zod';
import type {Connection} from './types';
import {leetcodeContests,providerProfile,submissionCalendar} from './profile.ts';

const count=z.number().int().min(0).max(10000000);
export const leetcodeSolves=z.array(z.object({difficulty:z.enum(['All','Easy','Medium','Hard']),count})).length(4).refine(rows=>new Set(rows.map(r=>r.difficulty)).size===4,'Incomplete solved counts');
export const leetcodeRanking=z.object({rating:z.number().finite().positive(),globalRanking:count.nullable().optional(),attendedContestsCount:count,totalParticipants:count.optional(),topPercentage:z.number().finite().min(0).max(100).nullable().optional()}).nullable();
export const leetcodeHistory=z.array(z.object({attended:z.boolean(),rating:z.number().finite().nullable(),ranking:count.nullable(),problemsSolved:count.nullable(),totalProblems:count.nullable(),finishTimeInSeconds:z.number().finite().min(0).nullable(),contest:z.object({title:z.string().min(1).max(150),titleSlug:z.string().max(150).optional(),startTime:z.number().finite().positive().max(8640000000000)})})).max(10000);
export type LeetcodeProfilePart='solves'|'contests'|'calendar';
export type LeetcodeObservation={source:'public'|'browser';at:string};
type Update={solves?:unknown;history?:unknown;ranking?:unknown;calendar?:unknown};

/** Each source section validates before mutation. A browser import never locks
 * out future public refreshes; older known observations cannot replace newer ones. */
export function applyLeetcodeProfile(c:Connection,input:Update,observation:LeetcodeObservation){
 z.string().datetime().parse(observation.at);const previous=providerProfile(c),observed={...previous.leetcodeObserved};
 const fresh=(part:LeetcodeProfilePart)=>!observed[part]||Date.parse(observed[part]!.at)<=Date.parse(observation.at);
 const data={...previous},stats={...c.stats};let changed=false;
 if(input.solves!==undefined){const rows=leetcodeSolves.parse(input.solves);if(fresh('solves')){Object.assign(stats,Object.fromEntries(rows.map(r=>[r.difficulty,r.count])));delete data.profileError;observed.solves=observation;changed=true;}}
 if(input.history!==undefined){
  const history=leetcodeHistory.parse(input.history),ranking=leetcodeRanking.parse(input.ranking);
  if(fresh('contests')){
   data.contests=leetcodeContests(history);stats.contests=data.contests.length;
   delete stats.contestRating;delete stats.globalRanking;delete stats.topPercentage;
   if(ranking){stats.contestRating=Math.round(ranking.rating);if(ranking.globalRanking)stats.globalRanking=ranking.globalRanking;if(ranking.topPercentage!=null)stats.topPercentage=ranking.topPercentage;}
   data.leetcodeRankingStatus=ranking?'ranked':'unranked';
   data.contestCoverage=(observation.source==='browser'?'Signed-in':'Public')+' LeetCode history. Entries without a positive rank are reported separately from ranked results.';
   delete data.contestError;observed.contests=observation;changed=true;
  }
 }
 if(input.calendar!==undefined){
  const raw=z.string().max(100000).parse(input.calendar);
  z.record(z.string().regex(/^\d+$/).refine(epoch=>Number(epoch)<=8640000000000),count).parse(JSON.parse(raw));
  const calendar=submissionCalendar(raw);
  if(fresh('calendar')){data.calendar=calendar;data.calendarCoverage=(observation.source==='browser'?'Signed-in':'Public')+' LeetCode daily submission calendar (provider dates).';delete data.calendarError;observed.calendar=observation;changed=true;}
 }
 if(changed){data.leetcodeObserved=observed;c.data=data;c.stats=stats;}return changed;
}
