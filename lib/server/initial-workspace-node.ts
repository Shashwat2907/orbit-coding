import type {Workspace} from '../domain/types';
import {today} from '../domain/planning.ts';
// Existing personal records must arrive through verified migration, never signup.
export function initialWorkspace():Workspace {
 const date=today();
 return {
  identity:{name:'Your workspace',username:'',handles:{}},version:1,revision:1,
  importedAt:new Date().toISOString(),tasks:[],problems:[],checks:[],attempts:[],
  sessions:[],messages:[],proposals:[],jobs:[],insights:[],notifications:[],searchIndex:[],audit:[],
  sheetBaselines:{},aiUsage:{date,count:0},setupAcknowledged:false,
  connections:[
   {id:'leetcode',label:'LeetCode',status:'not_connected',message:'Connect your LeetCode account'},
   {id:'codeforces',label:'Codeforces',status:'not_connected',message:'Connect your Codeforces account'},
   {id:'github',label:'GitHub',status:'not_connected',message:'Connect GitHub and choose learning repositories'},
   {id:'icloud',label:'iCloud Calendar',status:'not_connected',message:'Connect read-only availability'},
   {id:'gemini',label:'Orbit intelligence',status:'not_connected',message:'Set up coaching when you are ready'},
  ],
  settings:{startDate:date,weekdayMinutes:0,weekendMinutes:0,weekdayMax:480,weekendMax:720,
   dsaRatio:.6,collegeMinutes:0,homeworkMinutes:0,absences:[],maintenanceMinutes:0,
   windows:{weekday:[],weekend:[]},theme:'system',reminders:false,startReminder:'07:00',
   endReminder:'23:30',reviewReminder:'23:00',robotMotion:true,aiConsent:false,calendars:[]},
 };
}
