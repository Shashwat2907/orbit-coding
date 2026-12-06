import {z} from 'zod';
import type {Settings} from './types';
import {coachingStyle,coachingStyles} from './coaching-thread.ts';
const date=z.string().refine(value=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value,'Choose a valid date.');
const time=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/,'Choose a valid time.');
const integer=(min:number,max:number)=>z.number().int().min(min).max(max);
export const dailyCapacitySchema=z.object({collegeMinutes:integer(0,180),homeworkMinutes:integer(0,480)}).strict();
export const defaultsSchema=dailyCapacitySchema.extend({weekdayMinutes:integer(30,480),weekendMinutes:integer(30,720),maintenanceMinutes:integer(30,60)}).strict();
// Fresh workspaces have zero targets until setup. They are valid comparison
// baselines even though a newly saved target follows the existing minimums.
const expectedDefaultsSchema=defaultsSchema.extend({weekdayMinutes:integer(0,480),weekendMinutes:integer(0,720),maintenanceMinutes:integer(0,60)});
const window=z.object({time,minutes:integer(15,120),label:z.string().max(40)}).strict();
export const studyWindowsSchema=z.object({weekday:z.array(window).min(1).max(8),weekend:z.array(window).min(1).max(8)}).strict().refine(windows=>Object.values(windows).every(slots=>{
 const ranges=slots.map(w=>{const [h,m]=w.time.split(':').map(Number);return [h*60+m,h*60+m+w.minutes];}).sort((a,b)=>a[0]-b[0]);
 return ranges.every((range,i)=>range[1]<=1440&&(i===0||range[0]>=ranges[i-1][1]));
}),'Study windows must fit within one day without overlapping.');
export const remindersSchema=z.object({startReminder:time,endReminder:time,reviewReminder:time,reminders:z.boolean()}).strict();
const expectedWindowsSchema=z.object({weekday:z.array(window).max(8),weekend:z.array(window).max(8)}).strict();
export const preferenceEditSchema=z.discriminatedUnion('kind',[
 z.object({kind:z.literal('defaults'),values:defaultsSchema,expected:expectedDefaultsSchema}).strict(),
 z.object({kind:z.literal('day'),date,values:dailyCapacitySchema,expected:dailyCapacitySchema}).strict(),
 z.object({kind:z.literal('windows'),values:studyWindowsSchema,expected:expectedWindowsSchema.nullable()}).strict(),
 z.object({kind:z.literal('reminders'),values:remindersSchema,expected:remindersSchema}).strict(),
 z.object({kind:z.literal('absence'),date,absent:z.boolean(),expectedAbsent:z.boolean()}).strict(),
 z.object({kind:z.literal('motion'),value:z.boolean(),expected:z.boolean()}).strict(),
 z.object({kind:z.literal('coaching-style'),value:z.enum(coachingStyles),expected:z.enum(coachingStyles)}).strict(),
]);
export type PreferenceEdit=z.infer<typeof preferenceEditSchema>;
export const defaultPreferences=(s:Settings)=>({collegeMinutes:s.collegeMinutes,homeworkMinutes:s.homeworkMinutes,weekdayMinutes:s.weekdayMinutes,weekendMinutes:s.weekendMinutes,maintenanceMinutes:s.maintenanceMinutes});
export const dailyPreferences=(s:Settings,date:string)=>({collegeMinutes:s.availability?.[date]?.collegeMinutes??s.collegeMinutes,homeworkMinutes:s.availability?.[date]?.homeworkMinutes??s.homeworkMinutes});
export const reminderPreferences=(s:Settings)=>({startReminder:s.startReminder,endReminder:s.endReminder,reviewReminder:s.reviewReminder,reminders:s.reminders});
export class PreferenceConflict extends Error {constructor(){super('These preferences changed on another device. Your edits are kept. Review the saved values before retrying.');}}
function canonical(value:unknown):unknown{return Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([key,item])=>[key,canonical(item)])):value;}
export const samePreferences=(a:unknown,b:unknown)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
function guard(actual:unknown,expected:unknown,desired:unknown){if(!samePreferences(actual,expected)&&!samePreferences(actual,desired))throw new PreferenceConflict();}
// Compare only the edited section. Captures or edits to another date must not
// invalidate it, and a retry after a lost acknowledgement is idempotent.
export function applyPreferenceEdit(settings:Settings,input:unknown){
 const edit=preferenceEditSchema.parse(input);
 switch(edit.kind){
  case 'defaults':guard(defaultPreferences(settings),edit.expected,edit.values);Object.assign(settings,edit.values);break;
  case 'day':guard(dailyPreferences(settings,edit.date),edit.expected,edit.values);settings.availability={...settings.availability,[edit.date]:{...settings.availability?.[edit.date],...edit.values}};break;
  case 'windows':guard(settings.windows??null,edit.expected,edit.values);settings.windows=structuredClone(edit.values);break;
  case 'reminders':guard(reminderPreferences(settings),edit.expected,edit.values);Object.assign(settings,edit.values);break;
  case 'absence':{const current=settings.absences.includes(edit.date);guard(current,edit.expectedAbsent,edit.absent);const dates=new Set(settings.absences);if(edit.absent)dates.add(edit.date);else dates.delete(edit.date);if(dates.size>365)throw Error('Keep at most 365 planned absence dates.');settings.absences=[...dates].sort();break;}
  case 'motion':guard(settings.robotMotion,edit.expected,edit.value);settings.robotMotion=edit.value;break;
  case 'coaching-style':
   guard(coachingStyle(settings),edit.expected,edit.value);
   if(edit.value==='default')delete settings.coachingStyle;
   else settings.coachingStyle=edit.value;
   break;
 }
 return edit;
}
