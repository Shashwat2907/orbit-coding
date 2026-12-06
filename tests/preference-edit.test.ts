import test from 'node:test';
import assert from 'node:assert/strict';
import {z} from 'zod';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import * as preferences from '../lib/domain/preference-edit.ts';
import {workspaceMutation,guardedWorkspaceEdit} from '../lib/client/workspace-mutation.ts';
import {moduleAt} from './fixtures/module-at.ts';
const day='2026-11-07',other='2026-11-08';
test('daily edits preserve other dates and a scheduled capacity override',()=>{
 const s=initialWorkspace().settings;s.availability={[day]:{collegeMinutes:30,homeworkMinutes:40,availableMinutes:300},[other]:{collegeMinutes:20,homeworkMinutes:10}};
 preferences.applyPreferenceEdit(s,{kind:'day',date:day,expected:{collegeMinutes:30,homeworkMinutes:40},values:{collegeMinutes:60,homeworkMinutes:0}});
 assert.deepEqual(s.availability[day],{collegeMinutes:60,homeworkMinutes:0,availableMinutes:300});assert.deepEqual(s.availability[other],{collegeMinutes:20,homeworkMinutes:10});
});
test('fresh zero targets and empty windows can be used as baselines when configuring valid preferences',()=>{
 const s=initialWorkspace().settings;preferences.applyPreferenceEdit(s,{kind:'defaults',expected:preferences.defaultPreferences(s),values:{collegeMinutes:0,homeworkMinutes:0,weekdayMinutes:120,weekendMinutes:180,maintenanceMinutes:30}});preferences.applyPreferenceEdit(s,{kind:'windows',expected:{weekday:[],weekend:[]},values:{weekday:[{time:'07:00',minutes:60,label:'Study'}],weekend:[{time:'07:00',minutes:60,label:'Study'}]}});assert.equal(s.weekdayMinutes,120);assert.equal(s.windows?.weekday.length,1);
});
test('real edits to the same section conflict, while unrelated changes and acknowledged retries are safe',()=>{
 const s=initialWorkspace().settings,expected=preferences.defaultPreferences(s),values={...expected,weekdayMinutes:120,weekendMinutes:180,maintenanceMinutes:30};s.robotMotion=false;s.availability={[other]:{collegeMinutes:20,homeworkMinutes:30}};
 preferences.applyPreferenceEdit(s,{kind:'defaults',expected,values});assert.equal(s.weekdayMinutes,120);assert.equal(s.robotMotion,false);assert(s.availability[other]);
 preferences.applyPreferenceEdit(s,{kind:'defaults',expected,values});s.weekdayMinutes=180;assert.throws(()=>preferences.applyPreferenceEdit(s,{kind:'defaults',expected,values}),preferences.PreferenceConflict);assert.equal(s.weekdayMinutes,180);
});
test('planned absence changes update one membership without deleting another device’s dates',()=>{
 const s=initialWorkspace().settings;s.absences=[other];preferences.applyPreferenceEdit(s,{kind:'absence',date:day,absent:true,expectedAbsent:false});assert.deepEqual(s.absences,[day,other]);preferences.applyPreferenceEdit(s,{kind:'absence',date:day,absent:true,expectedAbsent:false});assert.deepEqual(s.absences,[day,other]);preferences.applyPreferenceEdit(s,{kind:'absence',date:day,absent:false,expectedAbsent:true});assert.deepEqual(s.absences,[other]);
});
test('invalid calendar dates, fractional or missing minutes, bad times and overlapping windows are rejected',()=>{
 const s=initialWorkspace().settings,base=preferences.dailyPreferences(s,day);
 for(const bad of [{date:'2026-02-30',values:base},{date:day,values:{...base,collegeMinutes:NaN}},{date:day,values:{...base,homeworkMinutes:0.5}}])assert.throws(()=>preferences.applyPreferenceEdit(s,{kind:'day',expected:base,...bad}));
 const values={weekday:[{time:'23:30',minutes:60,label:'Study'}],weekend:[{time:'07:00',minutes:60,label:'Study'}]};assert.equal(preferences.studyWindowsSchema.safeParse(values).success,false);values.weekday=[{time:'07:00',minutes:60,label:'Study'},{time:'07:30',minutes:60,label:'Study'}];assert.equal(preferences.studyWindowsSchema.safeParse(values).success,false);
 assert.equal(preferences.remindersSchema.safeParse({...preferences.reminderPreferences(s),startReminder:'29:99'}).success,false);
});
test('guarded preference saves retry only workspace conflicts and retain their original field precondition',async()=>{
 let revision=1;const edits:unknown[]=[];const s=initialWorkspace().settings,edit={kind:'defaults',values:preferences.defaultPreferences(s),expected:preferences.defaultPreferences(s)};
 const payload={preferenceEdit:edit};await workspaceMutation({path:'workspace',payload,method:'PATCH',current:()=>({revision}),refresh:async()=>{revision++;},request:async r=>{edits.push([r,payload.preferenceEdit]);return edits.length===1?{ok:false,status:409,data:{code:'workspace_conflict'}}:{ok:true,status:200,data:{revision:3}};}});assert.equal(edits.length,2);assert.equal(edit.expected.weekdayMinutes,s.weekdayMinutes);
 assert.equal(guardedWorkspaceEdit('workspace',{preferenceEdit:edit,settings:{aiConsent:true}},'PATCH'),false);assert.equal(guardedWorkspaceEdit('workspace',{settings:{weekdayMinutes:120}},'PATCH'),false);assert.equal(guardedWorkspaceEdit('workspace',{preferenceEdit:{kind:'credentials'}},'PATCH'),false);
});
function routeFixture(){
 let state=initialWorkspace(),saves=0;class HttpError extends Error{status:number;constructor(status:number,message:string){super(message);this.status=status;}}class Conflict extends Error{}
 const route=moduleAt<{PATCH(r:Request):Promise<Response>}>('app/api/workspace/route.ts',{
  '@/lib/server/http':{owner:async()=> 'synthetic-owner',body:(r:Request)=>r.json(),version:z.number().int(),json:Response.json,HttpError,endpoint:async(fn:()=>Promise<Response>)=>{try{return await fn();}catch(e){return Response.json({error:e instanceof Error?e.message:'Failed'},{status:e instanceof HttpError?e.status:422});}}},
  '@/lib/server/store':{load:async()=>structuredClone(state),save:async(_owner:string,value:typeof state)=>{saves++;state=value;state.revision++;return state;},Conflict,readRevision:async()=>state.revision},'@/lib/server/workspace-read':{},'@/lib/server/dashboard':{},'@/lib/domain/dashboard':{},'@/lib/server/theme-preference':{isThemeOnlyUpdate:()=>false},'@/lib/server/credentials':{publicState:(s:unknown)=>s},zod:{z},'@/lib/domain/preference-edit':preferences,
 });
 const send=(body:unknown)=>route.PATCH(new Request('http://orbit.invalid/api/workspace',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify(body)}));return {send,state:()=>state,saves:()=>saves};
}
test('actual preferences endpoint keeps legacy patches, rejects mixed operations and distinguishes field conflicts',async()=>{
 const f=routeFixture();let r=await f.send({revision:0,settings:{robotMotion:false}});assert.equal(r.status,200);assert.equal(f.state().settings.robotMotion,false);
 const expected=preferences.defaultPreferences(f.state().settings),values={...expected,weekdayMinutes:120,weekendMinutes:180,maintenanceMinutes:30};r=await f.send({revision:1,preferenceEdit:{kind:'defaults',expected,values}});assert.equal(r.status,200);assert.equal(f.state().settings.weekdayMinutes,120);
 r=await f.send({revision:2,preferenceEdit:{kind:'defaults',expected,values:{...values,weekdayMinutes:180}}});assert.equal(r.status,409);assert.equal(f.state().settings.weekdayMinutes,120);
 r=await f.send({revision:2,settings:{robotMotion:true},preferenceEdit:{kind:'defaults',expected,values}});assert.equal(r.status,422);assert.equal(f.saves(),2);
});

test('coaching style uses the guarded workspace route, supports legacy defaults, and resets cleanly',async()=>{
 const fixture=routeFixture();
 const update=(value:string,expected:string)=>fixture.send({revision:fixture.state().revision,preferenceEdit:{kind:'coaching-style',value,expected}});
 const before=fixture.state().settings;
 assert.equal(before.coachingStyle,undefined);
 assert.equal((await update('example','default')).status,200);
 assert.deepEqual(fixture.state().settings,{...before,coachingStyle:'example'});
 assert.equal((await update('example','default')).status,200);
 assert.equal((await update('question','default')).status,409);
 assert.equal((await update('anything else','example')).status,422);
 assert.equal(fixture.state().settings.coachingStyle,'example');
 assert.equal((await update('default','example')).status,200);
 assert.deepEqual(fixture.state().settings,before);
 assert.equal(guardedWorkspaceEdit('workspace',{preferenceEdit:{kind:'coaching-style',expected:'example',value:'default'}},'PATCH'),true);
});
