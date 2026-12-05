import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mergedActivity,leetcodeContests,codeforcesContests,submissionCalendar} from '../lib/domain/profile.ts';
test('profile calendar avoids double counting overlapping AC imports but adds different platforms',()=>{
 const captured={leetcode:{'2026-10-09':4,'2026-10-10':1},codeforces:{'2026-10-09':3}},reported={leetcode:{'2026-10-09':8}};
 assert.deepEqual(mergedActivity(captured,reported,'all'),{'2026-10-09':11,'2026-10-10':1});assert.deepEqual(mergedActivity(captured,reported,'codeforces'),{'2026-10-09':3});
});
test('public contest records distinguish attendance from missing rating and keep zero solves',()=>{
 const rows=leetcodeContests([{attended:false,rating:1400,contest:{startTime:1,title:'Skipped'}},{attended:true,rating:0,ranking:0,problemsSolved:0,totalProblems:4,contest:{startTime:2,title:'Attended',titleSlug:'weekly-contest-1'}}]);
 assert.equal(rows.length,1);assert.equal(rows[0].rating,null);assert.equal(rows[0].rank,null);assert.equal(rows[0].solved,0);assert.equal(rows[0].url,'https://leetcode.com/contest/weekly-contest-1/');assert.deepEqual(leetcodeContests([]),[]);
});
test('Codeforces rating changes retain their own scale and stable contest identity',()=>{
 const [c]=codeforcesContests([{contestId:100,contestName:'Round 100',ratingUpdateTimeSeconds:100,oldRating:1400,newRating:1350,rank:125}]);assert.equal(c.previousRating,1400);assert.equal(c.rating,1350);assert.equal(c.provider,'codeforces');assert.equal(c.url,'https://codeforces.com/contest/100');
});
test('daily calendar rejects negative, fractional and malformed counters',()=>{
 const epoch=String(Date.UTC(2026,9,10)/1000);assert.deepEqual(submissionCalendar(JSON.stringify({[epoch]:5,bad:2,'1':-3,'2':1.5})),{'2026-10-10':5});
});
test('rolling activity metrics exclude out-of-range days and reset streaks on gaps',async()=>{
 const {activityMetrics}=await import('../lib/domain/profile.ts');assert.deepEqual(activityMetrics({'2026-10-08':2,'2026-10-09':4,'2026-10-10':0,'2026-10-11':1,'2025-01-01':30},['2026-10-08','2026-10-09','2026-10-10','2026-10-11']),{submissions:7,activeDays:3,longestStreak:2});
});
test('missing LeetCode rank cannot turn a preserved source rating into verified performance',async()=>{
 const {rankedRating}=await import('../lib/domain/profile.ts');const [c]=leetcodeContests([{attended:true,rating:1500,ranking:0,problemsSolved:0,totalProblems:4,contest:{startTime:2,title:'Reported attendance'}}]);assert.equal(c.rating,1500);assert.equal(rankedRating(c),null);assert.equal(rankedRating({...c,rank:200}),1500);
});

test('Codeforces zero and negative rating values survive without implying a contest start date',()=>{
 const records=codeforcesContests([{contestId:1,contestName:'Zero',ratingUpdateTimeSeconds:100,oldRating:-10,newRating:0,rank:2}]);assert.equal(records[0].rating,0);assert.equal(records[0].previousRating,-10);assert.equal(records[0].timestamp,new Date(100000).toISOString());
});
