import {test} from 'node:test';import assert from 'node:assert/strict';import {capacity,blocks,createProposal,applyProposal,undoProposal,reviseProposal,today,maintenance} from '../lib/domain/planning.ts';import {search,indexWorkspace} from '../lib/domain/search.ts';import type {Workspace,Task} from '../lib/domain/types.ts';
function task(id:string,minutes=120,prerequisite=''):Task{return {id,title:id,track:id.startsWith('W')?'web':'dsa',topic:'arrays',instructions:'Trace boundaries',criteria:'Explain',minimum:'',resource:'',resourceTitle:'',minutes,buffer:0,date:'2026-10-17',status:'not_started',logged:0,notes:'',evidence:'',prerequisite,scope:'Core',type:'Practice',sourceRow:7};}
function state(tasks:Task[]=[]):Workspace{return {version:1,revision:1,importedAt:'',tasks,problems:[],checks:[],attempts:[],sessions:[],messages:[],proposals:[],jobs:[],connections:[],insights:[],notifications:[],searchIndex:[],audit:[],sheetBaselines:{},aiUsage:{date:'',count:0},setupAcknowledged:false,settings:{startDate:'2026-10-17',weekdayMinutes:360,weekendMinutes:480,weekdayMax:480,weekendMax:720,dsaRatio:.6,collegeMinutes:60,homeworkMinutes:0,absences:[],maintenanceMinutes:60,theme:'light',reminders:false,startReminder:'07:00',endReminder:'23:30',reviewReminder:'23:00',robotMotion:true,aiConsent:false,calendars:[]}};}
test('IST dates and overlapping exam maintenance',()=>{assert.equal(today(new Date('2026-10-16T20:00:00Z')),'2026-10-17');assert(maintenance('2026-11-27'));assert(maintenance('2026-12-18'));assert(!maintenance('2026-12-19'));assert.equal(capacity(state(),'2026-11-27'),60);});
test('capacity respects absences, homework and selected calendar overlaps without double counting',()=>{const s=state();s.settings.absences=['2026-10-17'];assert.equal(capacity(s,'2026-10-17'),0);s.settings.absences=[];s.settings.homeworkMinutes=60;assert.equal(capacity(s,'2026-10-17'),420);s.connections=[{id:'icloud',label:'',status:'synced',message:'',data:{busy:[{start:'2026-10-17T07:00:00+05:30',end:'2026-10-17T09:00:00+05:30'},{start:'2026-10-17T08:00:00+05:30',end:'2026-10-17T09:00:00+05:30'}]}}];assert.equal(capacity(s,'2026-10-17'),300);assert(blocks(s,'2026-10-17').every(b=>b.minutes<=120));});
test('long outcomes split into capacity-safe blocks and dependencies follow their finish',()=>{const s=state([task('T1',360),task('T2',120,'T1'),task('W1',420)]),p=createProposal(s,'2026-10-09','baseline',true);assert(p.allocations!.every(b=>b.minutes<=120));const days=new Set(p.allocations!.map(b=>b.date));for(const day of days)assert(p.allocations!.filter(b=>b.date===day).reduce((n,b)=>n+b.minutes,0)<=capacity(s,day));const end=p.allocations!.filter(b=>b.taskId==='T1').map(b=>b.date).sort().at(-1)!;assert(p.allocations!.filter(b=>b.taskId==='T2').every(b=>b.date>end));assert.equal(p.allocations!.some(b=>b.taskId==='W1'),false);assert.equal(p.moves.some(b=>b.taskId==='W1'),false);});
test('cycles fail without mutating source dates',()=>{const s=state([task('T1',60,'T2'),task('T2',60,'T1')]);assert.throws(()=>createProposal(s,'2026-10-09','',true),/cyclic/);assert.equal(s.tasks[0].date,'2026-10-17');});
test('approval and undo protect later progress',()=>{const s=state([task('T1',360)]),p=createProposal(s,'2026-10-09','',true),date=s.tasks[0].date;applyProposal(s,p);s.revision++;undoProposal(s,p);assert.equal(s.tasks[0].date,date);const p2=createProposal(s,'2026-10-09','',true);applyProposal(s,p2);s.tasks[0].logged+=5;s.revision+=2;assert.throws(()=>undoProposal(s,p2),/Later progress/);});
test('completed and optional tasks create no compulsory recovery backlog',()=>{const done=task('T1');done.status='done';const optional=task('W1');optional.scope='Optional';const s=state([done,optional]);assert.equal(createProposal(s,'2026-10-17','').moves.length,0);});
test('persistent search opens exact record identities and tolerates title typos',()=>{const s=state([task('T0042')]);s.tasks[0].title='Binary search boundaries';indexWorkspace(s);assert.equal(search(s,'T0042')[0].id,'T0042');assert.equal(search(s,'bnry srch')[0].id,'T0042');});
import {diffLines} from '../lib/domain/diff.ts';
test('attempt line differences retain unchanged context and handle repeated lines',()=>{const lines=diffLines('int n = 0;\nreturn n;','int n = 1;\nreturn n;');assert.equal(lines.filter(l=>l.type==='added').length,1);assert.equal(lines.filter(l=>l.type==='removed').length,1);assert(lines.some(l=>l.type==='same'&&l.text==='return n;'));assert.deepEqual(diffLines('a\na','a').map(l=>l.type),['same','removed']);});

test('recovery survives unrelated sync while still detecting real learning or capacity changes',()=>{const s=state([task('T1',360)]),p=createProposal(s,'2026-10-09','',true);s.revision++;s.settings.theme='dark';applyProposal(s,p);s.revision++;s.tasks[0].notes='A better explanation';undoProposal(s,p);const next=createProposal(s,'2026-10-09','',true);s.settings.homeworkMinutes=30;assert.throws(()=>applyProposal(s,next),/progress changed/);});
test('busy intervals shift actual study starts rather than only shortening duration',()=>{const s=state();s.connections=[{id:'icloud',label:'',status:'synced',message:'',data:{busy:[{start:'2026-10-17T07:00:00+05:30',end:'2026-10-17T08:00:00+05:30'}]}}];assert.equal(blocks(s,'2026-10-17')[0].time,'08:00');assert.equal(blocks(s,'2026-10-17')[0].minutes,60);});

test('revised return capacity is proposed first and undo restores its earlier preferences',()=>{const s=state([task('T1',120),task('W1',120)]),p=createProposal(s,'2026-10-09','',true);s.proposals.push(p);const next=reviseProposal(s,p,{start:'2026-10-20',weekdayMinutes:120,weekendMinutes:240,reason:'A lighter return week'});assert.equal(s.settings.availability,undefined);assert.equal(s.settings.startDate,'2026-10-17');applyProposal(s,next);assert.equal(capacity(s,'2026-10-20'),120);assert.equal(s.settings.startDate,'2026-10-20');s.revision++;undoProposal(s,next);assert.equal(s.settings.startDate,'2026-10-17');assert.equal(s.settings.availability?.['2026-10-20'],undefined);});
test('recovery uses free capacity without postponing a dependency chain until the whole roadmap ends',()=>{const a=task('T1'),b=task('T2',120,'T1'),c=task('T3',120,'T2'),w=task('W1');a.date='2026-10-17';b.date='2026-10-18';c.date='2026-10-19';w.date='2027-05-01';const s=state([a,b,c,w]);s.studyBlocks=s.tasks.map(t=>({id:t.id,taskId:t.id,date:t.date,time:'07:00',minutes:120,continuation:false,buffer:false}));const p=createProposal(s,'2026-10-17','Missed one day');assert(p.allocations!.filter(x=>x.taskId.startsWith('T')).every(x=>x.date<'2026-11-01'));assert(!p.moves.some(x=>x.taskId==='W1'));});
test('buffer-first recovery retains chronological continuations and delays prerequisites until the actual final block',()=>{const a=task('T1',180),b=task('T2',60,'T1'),buffer=task('Tbuffer');a.date='2026-10-16';buffer.date='2026-10-25';buffer.scope='Optional';buffer.buffer=60;const s=state([a,b,buffer]),p=createProposal(s,'2026-10-16','Carry missed work'),parts=p.allocations!.filter(x=>x.taskId==='T1').sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time));assert(parts.some(x=>x.buffer));assert.equal(parts[0].continuation,false);assert(parts.slice(1).every(x=>x.continuation));assert.equal(p.moves.find(x=>x.taskId==='T1')!.to,parts[0].date);assert(p.allocations!.filter(x=>x.taskId==='T2').every(x=>x.date>parts.at(-1)!.date));});
test('tasks sharing a study window receive non-overlapping clock times',()=>{const s=state([task('T1',60),task('T2',60),task('W1',60)]),p=createProposal(s,'2026-10-09','Start',true);for(const date of new Set(p.allocations!.map(x=>x.date))){const parts=p.allocations!.filter(x=>x.date===date).sort((a,b)=>a.time.localeCompare(b.time));for(let i=1;i<parts.length;i++){const start=(time:string)=>{const [h,m]=time.split(':').map(Number);return h*60+m;};assert(start(parts[i].time)>=start(parts[i-1].time)+parts[i-1].minutes);}}});

test('dated and timed archived development still occupy capacity without appearing in the day plan',async()=>{
 const {dailyAgenda}=await import('../lib/domain/daily-agenda.ts');
 const day='2026-10-17',dsa=task('T1',40),timed=task('W1',60),dated=task('W2',40);
 const s=state([dsa,timed,dated]);
 s.settings.weekendMinutes=120;
 s.studyBlocks=[{id:'archived-block',taskId:timed.id,date:day,time:'07:00',minutes:60,continuation:false,buffer:false}];
 const before=structuredClone(s);
 const agenda=dailyAgenda(s,day);
 assert.equal(agenda.capacityMinutes,20);
 assert.equal(agenda.availableMinutes,20);
 assert.deepEqual(agenda.entries.map(entry=>[entry.start,entry.end,entry.task?.id]),[['08:00','08:20',undefined]]);
 assert.deepEqual(agenda.unallocated.map(entry=>entry.id),[dsa.id]);
 const proposal=createProposal(s,day,'Starting DSA',true);
 assert.deepEqual(proposal.allocations?.find(block=>block.id==='archived-block'),s.studyBlocks[0]);
 assert(proposal.allocations?.filter(block=>block.taskId===dsa.id&&block.date===day).every(block=>block.time>='08:00'&&block.minutes<=20));
 assert.deepEqual(s,before);
});

test('a mixed legacy pending preview cannot overwrite archived dates or blocks',()=>{
 const a=task('T1'),w=task('W1'),s=state([a,w]);
 s.studyBlocks=[{id:'archived-block',taskId:w.id,date:w.date,time:'07:00',minutes:60,continuation:false,buffer:false}];
 const pending=createProposal(s,w.date,'Starting DSA',true),before=structuredClone(s);
 const legacy={...pending,planKind:undefined,title:'Your combined starting schedule'};
 assert.throws(()=>applyProposal(s,{...legacy,allocations:legacy.allocations?.filter(block=>block.taskId!==w.id)}),/archived work/);
 assert.throws(()=>applyProposal(s,{...legacy,moves:[...legacy.moves,{taskId:w.id,from:w.date,to:'2026-10-25',minutes:60,reason:'Earlier proposal'}]}),/archived work/);
 assert.deepEqual(s,before);
 const fresh=reviseProposal(s,legacy,{start:'2026-10-21',weekdayMinutes:120,weekendMinutes:180,reason:'Fresh preview'});
 assert.equal(fresh.planKind,'initial');
 assert.equal(fresh.requestedStart,'2026-10-21');
 applyProposal(s,fresh);
 assert.equal(w.date,before.tasks[1].date);
 assert.deepEqual(s.studyBlocks?.filter(block=>block.taskId===w.id),before.studyBlocks);
 s.revision++;
 undoProposal(s,fresh);
 assert.deepEqual(s.studyBlocks,before.studyBlocks);
});

test('cached search excludes archived entries before the result cap and resolves an exact archived ID separately',async()=>{
 const {exactWorkspaceEvidence}=await import('../lib/domain/search.ts');
 const archived=Array.from({length:45},(_,index)=>task('W'+index));
 const dsa=task('T1'),s=state([...archived,dsa]);
 s.searchIndex=archived.map(t=>({id:t.id,kind:'task',title:'binary search',text:'arrays'}));
 s.searchIndex.push({id:dsa.id,kind:'task',title:'binary search practice',text:'arrays'});
 assert.deepEqual(search(s,'binary search').map(entry=>entry.id),[dsa.id]);
 assert.deepEqual(exactWorkspaceEvidence(s,archived[0].id),{kind:'task',id:archived[0].id});
});
