import {test} from 'node:test';
import assert from 'node:assert/strict';
import {roadmapWeek} from '../lib/domain/roadmap.ts';
import type {Task,StudyBlock} from '../lib/domain/types.ts';
const task=(id:string,date:string,status:Task['status']='not_started',track:Task['track']='dsa'):Task=>({id,title:id,date,status,track,topic:'Arrays',type:'Practice',scope:'Core',prerequisite:'',resource:'',resourceTitle:'',minutes:35,logged:0,buffer:0,instructions:'',criteria:'',minimum:'',notes:'',evidence:'',sourceRow:0});
const block=(id:string,taskId:string,date:string):StudyBlock=>({id,taskId,date,time:'21:00',minutes:20,buffer:false,continuation:true});
test('weekly navigation anchors Monday through Sunday across year boundaries',()=>{
 for(const date of ['2026-11-02','2026-11-06','2026-11-08']){const week=roadmapWeek({tasks:[]},date);assert.equal(week.start,'2026-11-02');assert.equal(week.end,'2026-11-08');assert.equal(week.days.length,7);}
 const week=roadmapWeek({tasks:[]},'2027-01-01');assert.equal(week.start,'2026-12-28');assert.equal(week.end,'2027-01-03');
});
test('continuation-only days contain their task, while repeated blocks do not repeat rows or weekly totals',()=>{
 const s={tasks:[task('continued','2026-10-30'),task('dated','2026-11-06')],studyBlocks:[block('a','continued','2026-11-07'),block('b','continued','2026-11-07'),block('c','dated','2026-11-06'),block('d','continued','2026-11-08'),block('outside','continued','2026-11-09'),block('orphan','missing','2026-11-07')]};
 const before=structuredClone(s),week=roadmapWeek(s,'2026-11-06');assert.deepEqual(week.days[5].tasks.map(t=>t.id),['continued']);assert.deepEqual(week.days[4].tasks.map(t=>t.id),['dated']);assert.equal(week.days[6].tasks.length,1);assert.equal(week.days[0].tasks.length,0);assert.equal(week.total,2);assert.deepEqual(s,before);
});
test('track filters preserve input order and count unique completed outcomes, not accepted solves',()=>{
 const s={tasks:[task('web','2026-11-06','done','web'),task('accepted','2026-11-06','solved'),task('learned','2026-11-06','independent'),task('assisted','2026-11-06','assisted'),task('later','2026-11-09')],studyBlocks:[block('a','learned','2026-11-07')]};
 const all=roadmapWeek(s,'2026-11-06');assert.equal(all.total,4);assert.equal(all.completed,3);assert.deepEqual(all.days[4].tasks.map(t=>t.id),['web','accepted','learned','assisted']);
 const dsa=roadmapWeek(s,'2026-11-06','dsa');assert.equal(dsa.total,3);assert.equal(dsa.completed,2);const web=roadmapWeek(s,'2026-11-06','web');assert.equal(web.total,1);assert.equal(web.completed,1);assert.equal(web.days[5].tasks.length,0);
});
