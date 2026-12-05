import {test} from 'node:test';
import assert from 'node:assert/strict';
import {codeforcesParticipationHistory,participationFromAuthor} from '../lib/domain/codeforces-participation.ts';
import type {Attempt} from '../lib/domain/types.ts';
const at='2026-10-19T12:00:00Z';
function attempt(id:string,contestId=100,index='A',type='PRACTICE',startTimeSeconds?:number):Attempt{return {id,provider:'codeforces',providerId:id,problemUrl:`https://codeforces.com/${contestId>=100000?'gym/'+contestId+'/problem/':'problemset/problem/'+contestId+'/'}${index}`,title:'Problem '+index,language:'C++',verdict:'OK',timestamp:at,assistance:'Unknown',codeforcesParticipation:participationFromAuthor(contestId,{participantType:type,startTimeSeconds})};}

test('only API participant types classify work; malformed or conflicting author data remains unknown',()=>{
 assert.equal(participationFromAuthor(100,null),undefined);assert.equal(participationFromAuthor(100,{participantType:'CONTESTANT',contestId:101}),undefined);assert.equal(participationFromAuthor(100,{participantType:'FUTURE'}),undefined);
 assert.deepEqual(participationFromAuthor(100,{participantType:'VIRTUAL',startTimeSeconds:-1,ghost:false}),{contestId:100,type:'VIRTUAL',source:'codeforces-api',ghost:false});
 const {groups,unclassifiedSubmissions}=codeforcesParticipationHistory([attempt('1',100,'A','FUTURE')],at);assert.equal(groups[0].type,'UNKNOWN');assert.equal(unclassifiedSubmissions,1);
});
test('official, practice and virtual sessions stay separate while Gym remains an independent venue',()=>{
 const rows=[attempt('1',100,'A','CONTESTANT'),attempt('2',100,'B','CONTESTANT'),attempt('3',100,'A','PRACTICE'),attempt('4',100,'A','VIRTUAL',1700000000),attempt('5',100,'A','VIRTUAL',1700100000),attempt('6',100001,'A','VIRTUAL',1700200000),attempt('7',100001,'B','PRACTICE')];
 const result=codeforcesParticipationHistory(rows,at);assert.equal(result.groups.length,6);assert.equal(result.classifiedSubmissions,7);assert.equal(result.groups.find(g=>g.type==='CONTESTANT')?.solved,2);assert.equal(result.groups.filter(g=>g.venue==='gym').length,2);assert(result.groups.filter(g=>g.venue==='gym').every(g=>g.url==='https://codeforces.com/gym/100001'));
});
test('deduplicate source IDs and accepted problems without fabricating rank, solve time or missing session starts',()=>{
 const a=attempt('1',100,'A','VIRTUAL'),b={...attempt('2',100,'A','VIRTUAL'),verdict:'WRONG_ANSWER'},c=attempt('3',100,'A','VIRTUAL');
 const result=codeforcesParticipationHistory([a,a,b,c],at);assert.equal(result.classifiedSubmissions,3);assert.equal(result.groups.length,1);assert.equal(result.groups[0].solved,1);assert.equal(result.groups[0].submissions,3);assert.equal(result.groups[0].sessionKnown,false);assert.equal('rank' in result.groups[0],false);assert.equal('timing' in result.groups[0],false);
});
test('full retained history includes older groups and separates ghost and non-contest work',()=>{
 const older={...attempt('older',99,'A','OUT_OF_COMPETITION'),timestamp:'2020-01-01T00:00:00Z'},ghost=attempt('ghost',100,'A','CONTESTANT');ghost.codeforcesParticipation!.ghost=true;
 const result=codeforcesParticipationHistory([...Array.from({length:250},(_,i)=>attempt(String(i),1000+i)),older,ghost,{...attempt('manual'),provider:'manual'}],at);
 assert.equal(result.groups.length,252);assert.equal(result.groups.at(-1)?.type,'OUT_OF_COMPETITION');assert.equal(result.groups.find(g=>g.ghost)?.type,'CONTESTANT');assert.equal(result.classifiedSubmissions,252);
});
