import test from 'node:test';
import assert from 'node:assert/strict';
import {formatDate,formatCalendarDay} from '../lib/domain/date-format.ts';

test('cached calendar labels preserve every existing format across year and leap-day boundaries',()=>{
 for(const day of ['2026-10-12','2026-12-31','2027-01-01','2028-02-29'])for(const options of [{weekday:'long',day:'numeric',month:'long'},{day:'numeric',month:'short'},{weekday:'short',day:'numeric',month:'short'},{day:'numeric',month:'short',year:'numeric'}] as Intl.DateTimeFormatOptions[]){
  const expected=new Intl.DateTimeFormat('en-IN',{...options,timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));
  assert.equal(formatCalendarDay(day,options),expected);assert.equal(formatCalendarDay(day,options),expected);
 }
});
test('timezone grouping keeps attempts on the correct Indian calendar day and separates locale/options',()=>{
 for(const instant of ['2026-10-11T18:29:59Z','2026-10-11T18:30:00Z'])for(const timeZone of ['Asia/Kolkata','UTC'])for(const locale of ['en-CA','en-IN']){
  const options={timeZone,year:'numeric',month:'2-digit',day:'2-digit'} as const;
  assert.equal(formatDate(new Date(instant),locale,options),new Intl.DateTimeFormat(locale,options).format(new Date(instant)));
 }
});
