import {test} from 'node:test';
import assert from 'node:assert/strict';
import {platformProblem,problemTopics,addTrackedProblem,applyPlatformMetadata,updatePersonalTopics} from '../lib/domain/problem-metadata.ts';
import {refreshMetadata,fetchProblemMetadata} from '../lib/server/problem-metadata.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {reconcile} from '../lib/domain/reconcile.ts';
import {trackerPage} from '../lib/domain/tracker-query.ts';
const data={title:'Two Sum',tags:['Array','Hash Table'],difficulty:'Easy'},url='https://leetcode.com/problems/two-sum/';
const filters={kind:'problems' as const,query:'',platform:'all',status:'all',difficulty:'',company:'',sort:'recent',offset:0,limit:40};
test('platform link validation canonicalizes supported variants and denies arbitrary upstream destinations',()=>{
 assert.equal(platformProblem(url+'description/?env=practice').url,url);
 assert.equal(platformProblem('https://codeforces.com/contest/1900/problem/a').url,'https://codeforces.com/problemset/problem/1900/A');
 assert.equal(platformProblem('https://codeforces.com/GYM/100001/problem/A').url,'https://codeforces.com/gym/100001/problem/A');
 for(const value of ['http://localhost:5173','https://leetcode.com.evil.example/problems/two-sum/','https://user:password@leetcode.com/problems/two-sum/','https://leetcode.com:8443/problems/two-sum/','https://codeforces.com/profile/alice','https://leetcode.com/problems/a%2fb/','https://example.com/problems/two-sum/'])assert.throws(()=>platformProblem(value));
});
test('manual tracking adds one unsolved item, deduplicates canonical URLs and preserves existing personal work',()=>{
 const s=initialWorkspace(),first=addTrackedProblem(s,{url,notes:'My trace',personalTopics:[' Recall ','recall']},data);
 assert.equal(first.created,true);assert.equal(s.attempts.length,0);assert.equal(s.tasks.length,0);assert.equal(first.problem.lastSolved,'');assert.deepEqual(first.problem.personalTopics,['Recall']);
 const duplicate=addTrackedProblem(s,{url:url+'submissions/123/',notes:'Different draft'},null);assert.equal(duplicate.created,false);assert.equal(duplicate.problem.id,first.problem.id);assert.equal(duplicate.problem.notes,'My trace');assert.equal(s.problems.length,1);
 const page=trackerPage(s.problems,[],{...filters,status:'unsolved',topic:'Hash Table'});assert.equal(page.total,1);assert.equal(trackerPage(s.problems,[],{...filters,status:'solved'}).total,0);
});
test('provider metadata and concurrent refresh preserve imported topics, personal assessment, notes and custom topics',()=>{
 const s=initialWorkspace(),p=addTrackedProblem(s,{url,notes:'Keep',personalTopics:['Boundary cases']},null).problem;p.topic='Imported reasoning';p.personalDifficulty='Needs a trace';
 const base=structuredClone(s),observed=structuredClone(s),current=structuredClone(s);
 applyPlatformMetadata(observed.problems[0],data);current.problems[0].notes='New note';current.problems[0].personalTopics=['My latest tag'];
 const merged=reconcile(base,observed,current).problems[0];assert.equal(merged.notes,'New note');assert.equal(merged.topic,'Imported reasoning');assert.equal(merged.personalDifficulty,'Needs a trace');assert.deepEqual(merged.personalTopics,['My latest tag']);assert.deepEqual(merged.platformTags,data.tags);
 assert.deepEqual(problemTopics(merged),['Array','Hash Table','Imported reasoning','My latest tag']);
 assert.throws(()=>updatePersonalTopics(merged,['Stale edit'],['Boundary cases']),/another device/);assert.deepEqual(merged.personalTopics,['My latest tag']);
});
test('bounded background metadata retries failed public reads and respects saved due times without AI',async()=>{
 const s=initialWorkspace();for(const slug of ['two-sum','three-sum','four-sum','five-sum'])addTrackedProblem(s,{url:'https://leetcode.com/problems/'+slug+'/'},null);
 const now=Date.parse('2026-10-17T10:00:00Z');let calls=0;
 const fetcher=async(value:string)=>{calls++;if(value.includes('three-sum'))throw Error('Temporary failure');return data;};
 const result=await refreshMetadata(s.problems,{limit:3,now,fetcher});assert.equal(calls,3);assert.equal(result.updated,2);assert.equal(result.remaining,1);assert.equal(s.problems[1].platformMetadata?.status,'unavailable');
 const personal=s.problems[1].personalTopics=['Keep'];await refreshMetadata(s.problems,{limit:3,now:now+1000,fetcher});assert.equal(calls,4);assert.deepEqual(s.problems[1].personalTopics,personal);assert.equal(s.jobs.length,0);assert.equal(s.aiUsage.count,0);
 const controller=new AbortController();controller.abort();await assert.rejects(refreshMetadata(s.problems,{now:now+86400000,signal:controller.signal,fetcher}));
});
test('metadata adapters use fixed public endpoints and cache the CF catalog without mixing problem tags',async()=>{
 const previous=globalThis.fetch,requests:string[]=[];
 globalThis.fetch=async(input)=>{const target=String(input);requests.push(target);if(target==='https://leetcode.com/graphql')return Response.json({data:{question:{title:'Metadata fixture',difficulty:'Medium',topicTags:[{name:'Graph'}]}}});return Response.json({status:'OK',result:{problems:[{contestId:999999,index:'A',name:'Alpha',tags:['math'],rating:800},{contestId:999999,index:'B',name:'Beta',tags:['dp'],rating:1400},{contestId:999998,index:'A',name:'Other contest',tags:['greedy']}]}});};
 try{
  const lc=await fetchProblemMetadata('https://leetcode.com/problems/metadata-fixture/');assert.deepEqual(lc.tags,['Graph']);
  const a=await fetchProblemMetadata('https://codeforces.com/contest/999999/problem/A'),b=await fetchProblemMetadata('https://codeforces.com/contest/999999/problem/B');assert.deepEqual(a.tags,['math']);assert.deepEqual(b.tags,['dp']);assert.equal(b.rating,1400);const other=await fetchProblemMetadata('https://codeforces.com/contest/999998/problem/A');assert.deepEqual(other.tags,['greedy']);assert.ok(requests.includes('https://codeforces.com/api/problemset.problems'));assert.equal(requests.filter(r=>r.startsWith('https://codeforces.com/api/')).length,1);
  await assert.rejects(fetchProblemMetadata('https://evil.example/'));assert.equal(requests.length,2);
 }finally{globalThis.fetch=previous;}
});
