import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {deriveInsights} from '../lib/domain/review.ts';
import {reviewChanges,reviewComparison,reviewContext,updateReviewFeedback} from '../lib/domain/review-feedback.ts';
import {filterReviewFindings,reviewFindings} from '../lib/domain/review-presentation.ts';
import type {Attempt,Insight} from '../lib/domain/types.ts';
function fixture(){
 const s=initialWorkspace(),a:Attempt={id:'a',provider:'leetcode',providerId:'1',title:'Two Sum',problemUrl:'https://leetcode.com/problems/two-sum/',verdict:'Wrong Answer',timestamp:'2026-11-06T00:00:00Z',language:'cpp',assistance:'Unknown',codeKey:'a'};
 const b:Attempt={...a,id:'b',providerId:'2',verdict:'Accepted',timestamp:'2026-11-06T00:10:00Z',codeKey:'b',changeSummary:{comparedTo:'a',added:3,removed:1},review:{classification:'fix',generatedAt:'2026-11-06T00:20:00Z',comparedTo:'a',summary:'The accumulator changed.',changes:[{category:'Implementation',observation:'The accumulator is wider.',evidence:'Current: `long long total=0;` Previous: `int total=0;`',nextStep:'Check the return type.'}],grounding:{version:1,matchedQuotes:2,withheldChanges:0,limits:['Explanation unverified.']},editorial:[],uncertainty:'Unexecuted.',recallPrompt:'Trace a large sum.',evidenceIds:['a','b']}};
 s.attempts=[a,b];s.insights=[{id:'analysis-b',kind:'focus',title:'Two Sum: change',body:b.review!.summary,evidenceIds:['a','b'],uncertainty:'Unexecuted.',action:'Check the return type.'}];return s;
}
test('Review exposes the exact available source pair, quote-checked changes and dated verdict evidence without changing state',()=>{
 const s=fixture(),before=structuredClone(s),view=reviewFindings(s)[0];assert.equal(view.comparison?.previous.id,'a');assert.equal(view.comparison?.current.id,'b');assert.equal(view.changes.length,1);assert.equal(view.generated,true);assert.equal(view.latest,s.attempts[1].timestamp);assert.deepEqual(view.evidence.map(e=>[e.kind,e.detail]),[['attempt-view','Wrong Answer · cpp'],['attempt-view','Accepted · cpp']]);assert.deepEqual(s,before);
});
test('missing code, unlinked/reversed/cross-problem pairs, invalid timestamps and source-association conflicts do not become comparisons',()=>{
 for(const change of [(s:ReturnType<typeof fixture>)=>{s.attempts[0].codeKey=undefined;},(s:ReturnType<typeof fixture>)=>{s.insights[0].evidenceIds=['b'];},(s:ReturnType<typeof fixture>)=>{s.attempts[0].timestamp='2026-11-07T00:00:00Z';},(s:ReturnType<typeof fixture>)=>{s.attempts[1].timestamp='unknown';},(s:ReturnType<typeof fixture>)=>{s.attempts[0].problemUrl='https://leetcode.com/problems/subsets/';}]){const s=fixture();change(s);assert.equal(reviewComparison(s,s.insights[0]),undefined);assert.equal(reviewChanges(s,s.insights[0]).length,0);}
 const s=fixture(),manual=s.attempts[1];manual.provider='manual';manual.problemUrl='https://leetcode.com/problems/subsets/';s.attempts.push({...manual,id:'platform',provider:'leetcode',problemUrl:s.attempts[0].problemUrl});s.attempts[0].problemUrl=manual.problemUrl;assert.equal(reviewComparison(s,s.insights[0]),undefined);
});
test('legacy unchecked claims stay out of the expanded code observations; line-count fallbacks remain available',()=>{
 const s=fixture();s.attempts[1].review!.grounding=undefined;assert.equal(reviewChanges(s,s.insights[0]).length,0);assert(deriveInsights(s).some(i=>i.id==='diff-b'));s.attempts[1].review!.grounding={version:1,matchedQuotes:0,withheldChanges:1,limits:[]};assert.equal(reviewChanges(s,s.insights[0]).length,0);
});
test('supported analysis suppresses only its matching duplicate line-count finding and preserves all original records and feedback',()=>{
 const s=fixture();s.reviewFeedback={'diff-b':{version:1,sourceVersion:'old',rating:'useful',dismissed:false,correction:'Keep my note.',updatedAt:'2026-11-06T00:00:00Z'}};const before=structuredClone(s),findings=deriveInsights(s);assert(findings.some(i=>i.id==='analysis-b'));assert(!findings.some(i=>i.id==='diff-b'));assert.deepEqual(s,before);
 s.attempts[1].changeSummary!.comparedTo='other';assert(deriveInsights(s).some(i=>i.id==='diff-b'));
});
test('feedback becomes stale when displayed observations change, while the saved correction survives',()=>{
 const s=fixture();s.insights=deriveInsights(s);const i=s.insights[0];updateReviewFeedback(s,{id:i.id,sourceVersion:i.sourceVersion,expectedFeedbackVersion:0,dismissed:true,correction:'Return type still needs checking.'});s.attempts[1].review!.changes[0].nextStep='Check the return type with an out-of-range sum.';s.insights=deriveInsights(s);const fresh=s.insights.find(i=>i.id==='analysis-b')!;assert.equal(fresh.feedback?.stale,true);assert.equal(fresh.feedback?.correctionStale,true);assert.equal(fresh.correction,'Return type still needs checking.');assert.equal(filterReviewFindings(reviewFindings(s),'','all',false).length,1);
});
test('filters distinguish next steps/progress and stale dismissals, search evidence titles, and never reorder stored findings',()=>{
 const s=fixture(),make=(id:string,kind:Insight['kind'],dismissed=false,stale=false):Insight=>({id,kind,title:id,body:'Observed work',action:'Inspect',uncertainty:'Limited',evidenceIds:['a','a','missing'],feedback:{version:1,sourceVersion:'v',rating:null,dismissed,correction:'',updatedAt:'2026-11-06T00:00:00Z',stale}});s.insights=[make('win','win'),make('next','focus'),make('hidden','risk',true),make('changed','focus',true,true)];const models=reviewFindings(s),before=models.map(m=>m.finding.id);assert.equal(models[0].evidence.length,2);assert.equal(models[0].evidence[1].kind,'evidence');assert.equal(filterReviewFindings(models,' Two Sum ','all',false).length,3);assert.deepEqual(filterReviewFindings(models,'','progress',false).map(m=>m.finding.id),['win']);assert.deepEqual(filterReviewFindings(models,'','next',false,'changed').map(m=>m.finding.id),['changed','next']);assert.equal(filterReviewFindings(models,'','all',true)[0].finding.id,'hidden');assert.deepEqual(models.map(m=>m.finding.id),before);assert.equal(reviewContext(s).attempts.size,2);
});
