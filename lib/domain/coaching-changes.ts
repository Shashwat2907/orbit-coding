import {diffLines} from './diff.ts';
// Source changes are observations, not proof of an algorithmic pivot.
export function coachingChanges(before:string,after:string) {
 if(before===after)return {changed:false,truncated:false,edits:[]};
 let oldLine=0,newLine=0;
 const edits=diffLines(before,after).flatMap<{kind:'added'|'removed';line:number;text:string}>(row=>{
  if(row.type==='same'){oldLine++;newLine++;return [];}
  if(row.type==='removed')return [{kind:row.type,line:++oldLine,text:row.text.slice(0,400)}];
  return [{kind:row.type,line:++newLine,text:row.text.slice(0,400)}];
 });
 return {changed:true,truncated:before.split('\n').length>600||after.split('\n').length>600||edits.length>60,edits:edits.slice(0,60)};
}
