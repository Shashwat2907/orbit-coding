import {test} from 'node:test';
import assert from 'node:assert/strict';
import {problemIdentity,workPeriods,problemFindings} from '../lib/domain/problem-history.ts';
import type {Attempt} from '../lib/domain/types.ts';
const a=(id:string,verdict:string,timestamp:string,extra:Partial<Attempt>={}):Attempt=>({id,verdict,timestamp,provider:'leetcode',providerId:id,problemUrl:'https://leetcode.com/problems/two-sum/',title:'Two Sum',language:'C++',assistance:'Unknown',...extra});
test('identifies the same problem across platform routes without merging different contests',()=>{
 assert.equal(problemIdentity('https://leetcode.com/problems/two-sum/submissions/123/?envType=daily-question'),'leetcode:two-sum');
 assert.equal(problemIdentity('https://codeforces.com/contest/100/problem/A'),problemIdentity('https://codeforces.com/problemset/problem/100/A'));
 assert.notEqual(problemIdentity('https://codeforces.com/contest/101/problem/A'),problemIdentity('https://codeforces.com/contest/100/problem/A'));
});
test('new recorded session separates revision work from original attempts',()=>{
 const rows=[a('1','Wrong Answer','2026-10-09T08:00:00Z',{sessionId:'first'}),a('2','Accepted','2026-10-09T08:10:00Z',{sessionId:'first'}),a('3','Accepted','2026-10-09T08:20:00Z',{sessionId:'revision'})];
 assert.equal(workPeriods(rows).length,2);assert.equal(workPeriods(rows)[1].basis,'recorded session');
 assert.equal(problemFindings(rows).find(x=>x.category==='Debugging')?.title,'Accepted after 2 observed submissions');
});
test('missing sessions are labeled inference, and clock gaps do not claim revision intent',()=>{
 const groups=workPeriods([a('1','Accepted','2026-10-09T08:00:00Z'),a('2','Accepted','2026-10-10T08:00:00Z')]);
 assert.equal(groups.length,2);assert.ok(groups.every(g=>g.basis==='inferred gap'));assert.ok(groups.every(g=>!g.label.includes('revision')));
});
test('counts only terminal failure evidence and never calls changes a strategy pivot',()=>{
 const findings=problemFindings([a('1','Pending','2026-10-09T08:00:00Z'),a('2','Time Limit Exceeded','2026-10-09T08:01:00Z'),a('3','Time Limit Exceeded','2026-10-09T08:02:00Z')]);
 assert.equal(findings.find(f=>f.category==='Efficiency')?.evidenceIds.length,2);
 assert.equal(findings.find(f=>f.category==='Coverage')?.evidenceIds.length,3);
 assert.ok(!findings.some(f=>f.title.includes('strategy')));
});
