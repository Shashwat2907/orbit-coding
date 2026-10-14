import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const script = readFileSync(new URL('../extension/problem-context.js', import.meta.url), 'utf8');
function context(path, {heading = 'APPROACH', title = 'Move Zeroes - LeetCode', anchors = [], statement = 'Move every zero to the end.'} = {}) {
  const sandbox = vm.createContext({location: {hostname: 'leetcode.com', pathname: path, href: 'https://leetcode.com' + path}, URL,
    document: {title, querySelector: selector => selector.includes('description_content') ? {innerText: statement} : null,
      querySelectorAll: () => [{tagName: 'H1', textContent: heading}, ...anchors]}});
  vm.runInContext(script, sandbox);
  return sandbox.OrbitProblemContext.read();
}
test('solution headings never override the canonical problem title', () => {
  assert.equal(context('/problems/move-zeroes/solutions/123/').title, 'Move Zeroes');
  assert.equal(context('/problems/move-zeroes/', {title: 'APPROACH - LeetCode'}).title, 'move zeroes');
});
test('matching problem anchor wins over unrelated headings and stale browser titles', () => {
  const result = context('/problems/two-sum/', {title: 'Move Zeroes - LeetCode', anchors: [{tagName: 'A', href: '/problems/two-sum/', textContent: '1. Two Sum'}, {tagName: 'A', href: '/problems/three-sum/', textContent: '3Sum'}]});
  assert.equal(result.title, 'Two Sum'); assert.equal(result.problemUrl, 'https://leetcode.com/problems/two-sum/');
});
test('SPA navigation uses the new URL, never a stale previous problem heading', () => {
  assert.equal(context('/problems/three-sum/', {heading: 'Two Sum'}).title, 'three sum');
  assert.equal(context('/problemset/'), null);
});

test('Codeforces context resolves only the exact submission row rather than a neighbouring problem',()=>{
 const sandbox=vm.createContext({URL,location:{hostname:'codeforces.com',pathname:'/contest/123/submission/456',href:'https://codeforces.com/contest/123/submission/456'},document:{querySelector:selector=>selector==='tr[data-submission-id="456"] a[href*="/problem/"]'?{href:'https://codeforces.com/contest/123/problem/B'}:null}});
 vm.runInContext(script,sandbox);const result=sandbox.OrbitProblemContext.read();assert.equal(result.problemUrl,'https://codeforces.com/problemset/problem/123/B');assert.equal(result.title,'123B');
});
