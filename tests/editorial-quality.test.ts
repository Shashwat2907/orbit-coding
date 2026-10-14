import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cppReferenceIssues,editorialIssues,queueEditorialRepair,needsEditorialRepair} from '../lib/domain/editorial-quality.ts';
import {editorialText,saveEditorial} from '../lib/domain/editorial.ts';
import type {Attempt,AttemptReview,Problem,Workspace} from '../lib/domain/types.ts';
const source='#include <string>\nclass Solution { public: std::string maxSumOfSquares(int num, int sum) { if (sum > num * 9) return ""; std::string out; for(int i=0;i<num;i++){int digit=std::min(9,sum);out.push_back(char(\'0\'+digit));sum-=digit;}return out;} };';
const reference=(cpp=source)=>({schemaVersion:2,classification:'baseline',summary:'You construct the digits greedily.',changes:[],editorial:['Brute','Better','Optimal'].map(level=>({level,approach:'Greedy construction',intuition:'Transfer a unit to the larger digit.',explanation:'Write larger digits before smaller ones.',cpp,walkthrough:'num=2, sum=17: write 9, then 8; output 98.',time:'O(num)',space:'O(num) output',relationship:level==='Optimal'?'submitted':'alternative'})),uncertainty:'Generated references are unexecuted.',recallPrompt:'Explain the exchange.',generatedAt:'now',evidenceIds:['a']}) as AttemptReview;
const attempt=(r:AttemptReview=reference())=>({id:'a',providerId:'1',title:'Maximize Sum of Squares of Digits',codeKey:'owner/a.cpp',review:r}) as Attempt;
test('placeholder returns fail, but an empty-string boundary guard in a real implementation passes',()=>{
 assert.match(cppReferenceIssues('class Solution {public: string maxSumOfSquares(int num,int sum){return "";}};',source).join(' '),/stub/);
 assert.deepEqual(cppReferenceIssues(source,source),[]);
 assert.deepEqual(cppReferenceIssues('int twice(int n){return n*2;}','int twice(int n){return n+n;}'),[]);
});
test('generated references require complete delimiters, function identity and no placeholders',()=>{
 assert.match(cppReferenceIssues('class Solution {public: string solve(int n){return std::to_string(n);}};',source).join(' '),/function name/);
 assert.match(cppReferenceIssues('int solve(int n){ // TODO implement here\n return n;').join(' '),/placeholder/);
 assert.match(cppReferenceIssues('int solve(int n){return n;').join(' '),/delimiters/);
 assert.match(cppReferenceIssues('```cpp\nint solve(int n){return n;}\n```').join(' '),/fences/);
 assert.deepEqual(cppReferenceIssues('int size(std::map<int,int>& a,int n){return a.size()+n;}','int size(std::map<int,int>& a,int limit){return limit+a.size();}'),[]);
});
test('string-output enumeration cannot silently construct an overflowing signed-integer range',()=>{
 const unsafe='string maxSumOfSquares(int num,int sum){int start=1;for(int i=0;i<num-1;i++)start*=10;int end=start*10;for(int v=start;v<end;v++){}return to_string(start);}';
 assert.match(cppReferenceIssues(unsafe,source).join(' '),/signed integer/);
 const stringBased='string maxSumOfSquares(int num,int sum){string candidate(num,\'0\');candidate[0]=\'1\';for(int i=num-1;i>=0;i--){if(candidate[i]<\'9\'){candidate[i]++;break;}}return candidate;}';
 assert.deepEqual(cppReferenceIssues(stringBased,source),[]);
});
test('position-based score claims are flagged while correct tie-breaking explanations remain allowed',()=>{
 const r=reference();r.editorial[0].approach='Maximize the sum of squares of digits';r.editorial[0].intuition='Larger digits at higher place values yield a quadratically larger score.';
 assert.match(editorialIssues(r).map(i=>i.message).join(' '),/digit positions/);
 r.editorial[0].intuition='Digit values determine the sum of squares. Sorting digits in descending order chooses the largest number among equal scores.';assert.deepEqual(editorialIssues(r),[]);
});
test('a discarded best score in generated candidate-selection code is not silently accepted',()=>{
 const code='string solve(int n){int maxScore=-1;string best;for(int i=0;i<n;i++){maxScore=i;best=to_string(i);}return best;}';
 assert.match(cppReferenceIssues(code).join(' '),/assigns maxScore but never reads/);
 assert.deepEqual(cppReferenceIssues(code.replace('maxScore=i;','if(i>maxScore)maxScore=i;')),[]);
});
test('real failed submitted code remains evidence; generated stubs are withheld rather than labelled complete',()=>{
 const r=reference('class Solution {public: string maxSumOfSquares(int num,int sum){return "";}};');
 const issues=editorialIssues(r);assert.equal(issues.length,2);assert.deepEqual(issues.map(i=>i.level),['Brute','Better']);
 const text=editorialText(attempt(r));assert.equal((text.match(/Implementation incomplete/g)||[]).length,2);assert.equal((text.match(/```cpp/g)||[]).length,1);assert.match(text,/Based on your submission/);
});
test('ordered complete approaches require concrete explanation fields and cannot all pretend to be submitted',()=>{
 const r=reference();assert.deepEqual(editorialIssues(r,source),[]);
 r.editorial[0].walkthrough='';r.editorial[1].relationship='submitted';r.editorial.reverse();
 const messages=editorialIssues(r).map(i=>i.message).join(' ');assert.match(messages,/in order/);assert.match(messages,/Only one approach/);assert.match(messages,/dry run/);
});
test('incomplete older reviews queue once, preserve personal editions and retain quota/retry waits',()=>{
 const p={id:'p'} as Problem;saveEditorial(p,{attemptId:'a',text:'My explanation',expectedVersion:0});
 const a=attempt(reference('string maxSumOfSquares(int num,int sum){return "";}'));
 const s={attempts:[a],problems:[p],jobs:[]} as unknown as Workspace;
 const job=queueEditorialRepair(s,a)!;assert(needsEditorialRepair(a));assert.equal(job.payload.reviewVersion,3);
 job.status='pending';job.nextAt='2099-01-01T00:00:00Z';job.error='Quota exhausted';job.attempts=2;
 assert.equal(queueEditorialRepair(s,a),job);assert.equal(s.jobs.length,1);assert.equal(job.nextAt,'2099-01-01T00:00:00Z');assert.equal(job.attempts,2);assert.equal(p.editorialEdits?.a.text,'My explanation');
 job.payload.reviewVersion=2;queueEditorialRepair(s,a);assert.equal(job.nextAt,'2099-01-01T00:00:00Z');assert.equal(job.error,'Quota exhausted');
 job.attempts=5;job.status='failed';queueEditorialRepair(s,a);assert.equal(job.attempts,5);assert.equal(job.status,'failed');
 a.review=reference();assert.equal(queueEditorialRepair(s,a),undefined);
});
test('missing source and validation records cannot queue a generated learning editorial',()=>{
 const s={jobs:[]} as unknown as Workspace,a=attempt();delete a.review;delete a.codeKey;assert.equal(queueEditorialRepair(s,a),undefined);
 a.codeKey='owner/a.cpp';a.providerId='local-test-1';assert.equal(queueEditorialRepair(s,a),undefined);assert.equal(s.jobs.length,0);
});
