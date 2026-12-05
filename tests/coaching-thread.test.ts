import {test} from 'node:test';import assert from 'node:assert/strict';
import {threadKey,modelHistory,inferHelpIntent,threadMessages} from '../lib/domain/coaching-thread.ts';
import {coachingChanges} from '../lib/domain/coaching-changes.ts';
const m=(id:string,text:string,conversationId:string,role:'user'|'assistant'='user',pending=false)=>({id,text,conversationId,role,pending,timestamp:'2026-10-10T12:00:00Z',intent:'discuss',evidenceIds:[]});
test('same problem keeps its conversation independent of roadmap task or submission URL',()=>{assert.equal(threadKey({taskId:'old',context:{problemUrl:'https://leetcode.com/problems/two-sum/submissions/123/'}}),threadKey({taskId:'new',context:{problemUrl:'https://leetcode.com/problems/two-sum/'}}));});
test('follow-up history preserves chronological roles, excludes pending/current/unrelated questions',()=>{const messages=[m('1','Budget is 7','problem:one'),m('2','Use an invariant','problem:one','assistant'),m('3','Unrelated','problem:two'),m('4','Failed request','problem:one','user',true),m('5','What was my budget?','problem:one','user',true)];assert.deepEqual(modelHistory(messages,'problem:one','5').map(x=>[x.role,x.parts[0].text]),[['user','Budget is 7'],['model','Use an invariant']]);assert.equal(threadMessages(messages,'problem:one',undefined,true).length,4);});
test('automatic help distinguishes hints, bugs, correctness checks and full solution requests',()=>{assert.equal(inferHelpIntent('Give me a tiny hint, not the solution'),'hint');assert.equal(inferHelpIntent('Why does this overflow?'),'debug');assert.equal(inferHelpIntent('Is my current solution ok?'),'review');assert.equal(inferHelpIntent('Explain the invariant'),'reasoning');assert.equal(inferHelpIntent('Give me the complete solution'),'solution');assert.equal(inferHelpIntent('What is the space complexity?'),'complexity');});
test('code follow-ups distinguish unchanged source from numbered edits and label truncation',()=>{assert.equal(coachingChanges('x','x').changed,false);assert.deepEqual(coachingChanges('int n = 0;\nreturn n;','long long n = 0;\nreturn n;').edits,[{kind:'added',line:1,text:'long long n = 0;'},{kind:'removed',line:1,text:'int n = 0;'}]);assert.equal(coachingChanges('a\n'.repeat(610),'b\n'.repeat(610)).truncated,true);});

test('negative solution language keeps automatic help at hint level',()=>{assert.equal(inferHelpIntent('Do not give me a full solution. Just a hint.'),'hint');assert.equal(inferHelpIntent('Give a hint, not a full solution.'),'hint');});

test('explicit typed and dictated input override stale voice UI state while older clients remain compatible',async()=>{
 const {coachingInteraction}=await import('../lib/domain/coaching-thread.ts');
 assert.deepEqual(coachingInteraction({inputSource:'typed',interactionMode:'voice'}),{inputSource:'typed',interactionMode:'text'});
 assert.deepEqual(coachingInteraction({inputSource:'dictation',interactionMode:'voice'}),{inputSource:'dictation',interactionMode:'text'});
 assert.deepEqual(coachingInteraction({interactionMode:'voice'}),{inputSource:'voice',interactionMode:'voice'});
 assert.deepEqual(coachingInteraction({}),{inputSource:'typed',interactionMode:'text'});
 const history=modelHistory([{...m('voice','Can you hear me?','problem:one'),inputSource:'voice' as const,interactionMode:'voice' as const},m('old','Old origin is unknown','problem:one')],'problem:one');
 assert.match(history[0].parts[0].text,/input source: voice; response mode: voice/);assert.equal(history[1].parts[0].text,'Old origin is unknown');
});
