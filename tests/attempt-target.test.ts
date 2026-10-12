import test from 'node:test';
import assert from 'node:assert/strict';
import type {Attempt} from '../lib/domain/types.ts';
import {attemptTarget,associatedInsights} from '../lib/domain/attempt-target.ts';
const original:Attempt={id:'manual-record',provider:'manual',providerId:'387502739',title:'Cover in Water',problemUrl:'https://leetcode.com/problems/maximum-average-subarray-i/',timestamp:'2026-08-18T02:32:57.000Z',verdict:'Wrong Answer',language:'C++',assistance:'Unknown',codeKey:'private/original.txt'};
const platform:Attempt={...original,id:'platform-record',provider:'codeforces',problemUrl:'https://codeforces.com/problemset/problem/1900/A',codeKey:'private/platform.txt'};
test('conflicting manual association opens the corroborated platform record without rewriting either source',()=>{
 const records=[original,platform],before=JSON.stringify(records),target=attemptTarget(original,records);
 assert.equal(target.attempt.id,platform.id);assert.equal(target.attempt.title,'Cover in Water');assert.equal(target.attempt.problemUrl,platform.problemUrl);assert.equal(target.attempt.codeKey,platform.codeKey);assert.ok(target.associationWarning);assert.equal(JSON.stringify(records),before);
});
test('title alone, ID alone or another time cannot redirect evidence',()=>{
 for(const changed of [{providerId:'other'},{title:'Another problem'},{timestamp:'2026-08-19T02:32:57.000Z'},{provider:'manual' as const},{problemUrl:'https://leetcode.com/problems/two-sum/'}])assert.equal(attemptTarget(original,[{...platform,...changed}]).attempt,original);
 assert.equal(attemptTarget(original,[]).attempt,original);
});
test('ambiguous cross-platform matches do not guess a destination',()=>{
 const other={...platform,id:'other',provider:'leetcode' as const,problemUrl:'https://leetcode.com/problems/cover-in-water/'};
 assert.equal(attemptTarget(original,[platform,other]).attempt,original);
});
test('correct platform entries and equivalent manual links keep their own source and ID',()=>{
 assert.equal(attemptTarget(platform,[original]).attempt,platform);
 const same={...original,problemUrl:'https://codeforces.com/contest/1900/problem/A'};
 assert.equal(attemptTarget(same,[platform]).attempt,same);
});

test('a conflicting manual verdict does not replace the platform verdict',()=>{
 const observed={...platform,verdict:'COMPILATION_ERROR'};const target=attemptTarget(original,[observed]);assert.equal(target.attempt.verdict,'COMPILATION_ERROR');assert.ok(target.associationWarning);assert.equal(original.verdict,'Wrong Answer');
});

test('conflicting analysis is shown as a source warning without changing saved insights or user corrections',()=>{
 const saved={id:'analysis-'+original.id,title:'Cover in Water: baseline',body:'Stub analysis',kind:'focus' as const,evidenceIds:[original.id],uncertainty:'Original limits',action:'Original advice',correction:'Keep my correction'};
 const before=JSON.stringify(saved),view=associatedInsights([saved],[original,platform])[0];
 assert.equal(view.kind,'risk');assert.match(view.title,/source association conflict/);assert.equal(view.correction,saved.correction);assert.deepEqual(view.evidenceIds,[original.id]);assert.equal(JSON.stringify(saved),before);
 assert.equal(associatedInsights([saved],[original])[0],saved);
});
