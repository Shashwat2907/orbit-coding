import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chatLibrary,conversationPage} from '../lib/domain/chat-library.ts';
import {threadKey,modelHistory} from '../lib/domain/coaching-thread.ts';
import type {Message} from '../lib/domain/types.ts';
const message=(id:string,conversationId:string,text='Question',role:'user'|'assistant'='user'):Message=>({id,conversationId,text,role,timestamp:'2026-10-11T10:00:00Z',intent:'discuss',evidenceIds:[]});
test('an explicit chat with the same problem keeps its own history while extension threads stay canonical',()=>{
 const key='chat:12345678-1234-1234-1234-123456789abc',context={problemUrl:'https://leetcode.com/problems/two-sum/'};
 assert.equal(threadKey({conversationId:key,context}),key);
 assert.equal(threadKey({conversationId:'problem:other',context}),'problem:leetcode:two-sum');
 const records=[message('1',key,'Remember this invariant'),message('2','problem:leetcode:two-sum','Unrelated attempt')];
 assert.equal(modelHistory(records,key).length,1);
});
test('library searches message contents and captured titles without conflating different chats',()=>{
 const records=[message('1','first','My invariant'),{...message('2','first','Try checking the budget','assistant'),context:{title:'Two Sum'}},message('3','second','Other problem')];
 const result=chatLibrary(records,'budget');assert.equal(result.length,1);assert.equal(result[0].id,'first');assert.equal(result[0].count,2);assert.equal(result[0].title,'My invariant');
 assert.equal(chatLibrary(records,'two sum')[0].id,'first');
});
test('history cursor includes every earlier turn exactly once, including tied timestamps and pending questions',()=>{
 const records:Message[]=Array.from({length:105},(_,i)=>({...message(String(i),'first','Turn '+i,i%2?'assistant':'user'),pending:i===104}));
 records.push(message('other','second','Private unrelated history'));
 let before:string|undefined,ids:string[]=[];
 do{const page=conversationPage(records,'first',before);ids=[...page.messages.map(m=>m.id),...ids];before=page.before||undefined;}while(before);
 assert.deepEqual(ids,Array.from({length:105},(_,i)=>String(i)));assert.equal(new Set(ids).size,105);
 assert.equal(conversationPage(records,'first').messages.at(-1)?.pending,true);
 assert.throws(()=>conversationPage(records,'first','other'),/page changed/);
});
test('saved titles are searchable and inherited object names cannot become titles',()=>{
 const records=[message('1','constructor','Explain the invariant')];
 assert.equal(chatLibrary(records)[0].title,'Explain the invariant');
 assert.equal(chatLibrary(records,'Sliding window',{constructor:'Sliding window'})[0].title,'Sliding window');
});
