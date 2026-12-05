import {z} from 'zod';
import {problemIdentity} from './problem-history.ts';
import {addTrackedProblem,platformProblem} from './problem-metadata.ts';
import {changeRevisionList,RevisionListError} from './revision-lists.ts';
import type {Problem,Workspace} from './types.ts';

export const practiceImportLimit=200;
export const practiceImportMaxChars=128_000;
export const practiceImportSource='Imported practice list';

type Entry={url:string;title:string;note:string};
type PreviewEntry=Entry&{identity:string;displayTitle:string;tracked:boolean};
type ImportInput={id:string;name:string;expectedRevision:number;entries:Entry[]};

export const practiceImportInput=z.discriminatedUnion('action',[
 z.object({
  action:z.literal('apply'),id:z.uuid(),name:z.string().trim().min(1).max(80),
  expectedRevision:z.number().int().positive(),revision:z.number().int().positive(),
  entries:z.array(z.object({url:z.string().min(1).max(1200),title:z.string().max(500),note:z.string().max(1000)}).strict()).min(1).max(practiceImportLimit),
 }).strict(),
 z.object({
  action:z.literal('undo'),id:z.uuid(),
  expectedVersion:z.number().int().positive(),revision:z.number().int().positive(),
 }).strict(),
]);

// Read quoted CSV/TSV cells, including embedded line breaks and escaped quotes.
function rows(text:string,separator:string):string[][]{
 const result:string[][]=[];
 let row:string[]=[],cell='',quoted=false;
 for(let index=0;index<text.length;index++){
  const character=text[index];
  if(character==='"'&&(quoted||!cell)){
   if(quoted&&text[index+1]==='"'){cell+='"';index++;}
   else quoted=!quoted;
  }else if(!quoted&&(character===separator||character==='\n')){
   row.push(cell.trim());cell='';
   if(character==='\n'){result.push(row);row=[];}
  }else cell+=character;
 }
 if(quoted)throw new RevisionListError('A quoted CSV or TSV cell is missing a closing quote.');
 if(cell||row.length)result.push([...row,cell.trim()]);
 return result;
}
function validLink(raw:string){
 if(!raw||raw.length>1200)return;
 try{const link=platformProblem(raw);return link.url.length<=1200?link:undefined;}catch{return undefined;}
}

const urlHeaders=new Set(['url','link','problem url','problem link','leetcode link','codeforces link']);
const titleHeaders=new Set(['title','problem title','problem name','name','problem']);
const noteHeaders=new Set(['notes','note','reminder']);

export function previewPracticeImport(raw:string,problems:Problem[]){
 if(raw.length>practiceImportMaxChars)throw new RevisionListError('This file or paste is too large. Split it into smaller lists.');
 const text=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
 const first=text.split('\n',1)[0];
 const separator=first.includes('\t')?'\t':',';
 const records=rows(text,separator);
 const header=records[0]?.map(cell=>cell.toLowerCase().replace(/[_-]+/g,' '))||[];
 const urlColumn=header.findIndex(cell=>urlHeaders.has(cell));
 const titleColumn=header.findIndex(cell=>titleHeaders.has(cell));
 const noteColumn=header.findIndex(cell=>noteHeaders.has(cell));
 const known=new Map(problems.map(problem=>[problemIdentity(problem.url),problem]));
 const seen=new Set<string>(),entries:PreviewEntry[]=[];
 const skipped:{row:number;reason:string}[]=[];
 records.forEach((record,index)=>{
  if((index===0&&urlColumn>=0)||!record.some(Boolean))return;
  const matching=urlColumn>=0?[validLink(record[urlColumn])].filter(Boolean):record.map(validLink).filter(Boolean);
  if(matching.length!==1){skipped.push({row:index+1,reason:matching.length?'More than one problem link':'No LeetCode or Codeforces problem link'});return;}
  const link=matching[0]!,identity=problemIdentity(link.url);
  if(seen.has(identity)){skipped.push({row:index+1,reason:'Duplicate problem'});return;}
  if(entries.length>=practiceImportLimit){skipped.push({row:index+1,reason:'This list already has 200 valid links'});return;}
  const title=titleColumn>=0?record[titleColumn]||'':'',note=noteColumn>=0?record[noteColumn]||'':'';
  if(title.length>500||note.length>1000){skipped.push({row:index+1,reason:'Title or reminder is too long'});return;}
  seen.add(identity);
  entries.push({url:link.url,identity,title,note,displayTitle:known.get(identity)?.title||title||link.key.replaceAll('-',' ').replace(':',' ').slice(0,500),tracked:known.has(identity)});
 });
 return {entries,skipped};
}

export function applyPracticeImport(state:Workspace,input:ImportInput,at=new Date().toISOString()){
 const existing=state.revisionLists?.find(list=>list.id===input.id);
 if(existing?.practiceImport)return {list:existing,changed:false};
 if(existing||state.revision!==input.expectedRevision)throw new RevisionListError('Your workspace changed. Refresh the preview before importing.',409);
 const known=new Map(state.problems.map(problem=>[problemIdentity(problem.url),problem]));
 const entries=input.entries.map(entry=>({...entry,link:validLink(entry.url)}));
 if(entries.some(entry=>!entry.link))throw new RevisionListError('Use valid LeetCode or Codeforces problem links.');
 const identities=entries.map(entry=>problemIdentity(entry.link!.url));
 if(new Set(identities).size!==entries.length)throw new RevisionListError('The import contains duplicate problems.');
 if((state.revisionLists||[]).reduce((total,list)=>total+list.items.length,0)+entries.length>2000)throw new RevisionListError('Keep at most 2,000 entries across saved lists.');
 const newCount=identities.filter(identity=>!known.has(identity)).length;
 if(newCount&&state.problems.length+newCount>5000)throw new RevisionListError('Keep at most 5,000 tracked problems.');
 const {list}=changeRevisionList(state,{action:'create',name:input.name},at);
 list.id=input.id;
 list.practiceImport={createdProblemIds:[]};
 for(const [index,entry] of entries.entries()){
  const identity=identities[index];
  let problem=known.get(identity);
  if(!problem){
   problem=addTrackedProblem(state,{url:entry.link!.url,title:entry.title||entry.link!.key.replaceAll('-',' ').replace(':',' ').slice(0,500)},null,at).problem;
   problem.source=practiceImportSource;
   list.practiceImport.createdProblemIds.push(problem.id);
  }
  list.items.push({id:crypto.randomUUID(),problemId:problem.id,identity,title:problem.title.slice(0,500),addedAt:at,note:entry.note});
 }
 return {list,changed:true};
}

export function undoPracticeImport(state:Workspace,id:string,expectedVersion:number){
 const list=state.revisionLists?.find(candidate=>candidate.id===id);
 if(!list)return false; // An already-applied undo is safe to retry.
 if(!list.practiceImport)throw new RevisionListError('This list was created outside an import.',409);
 if(state.proposals.some(proposal=>proposal.revisionPlan?.listId===id&&['pending','accepted'].includes(proposal.status)))throw new RevisionListError('This list has a calendar plan. Keep the list and manage the plan separately.',409);
 if(list.version!==expectedVersion||list.version!==1)throw new RevisionListError('This list has changed since import. Keep the changes or archive it from the list menu.',409);
 const retained=new Set([
  ...state.attempts.map(attempt=>problemIdentity(attempt.problemUrl)),
  ...state.tasks.map(task=>problemIdentity(task.resource)),
  ...state.messages.flatMap(message=>message.context?.problemUrl?[problemIdentity(message.context.problemUrl)]:[]),
  ...Object.keys(state.practiceReviews||{}),
  ...state.proposals.flatMap(proposal=>proposal.revisionPlan?.entries.map(entry=>entry.identity)||[]),
  ...(state.revisionLists||[]).filter(candidate=>candidate.id!==id).flatMap(candidate=>candidate.items.map(item=>item.identity)),
 ]);
 const imported=new Set(list.practiceImport.createdProblemIds);
 const byId=new Map(list.items.map(item=>[item.problemId,item]));
 // Company tags are added on every workspace load from a bundled catalog.
 // They do not represent an edit, observation or personal evidence.
 const snapshot=(problem:Problem)=>JSON.stringify(Object.fromEntries(Object.entries(problem)
  .filter(([key])=>key!=='id'&&key!=='companies').sort(([left],[right])=>left.localeCompare(right))));
 state.problems=state.problems.filter(problem=>{
  if(!imported.has(problem.id)||retained.has(problemIdentity(problem.url)))return true;
  const original=byId.get(problem.id);
  // A synthesized baseline makes any edits or later provider metadata a
  // reason to preserve the record, even if the import started it.
  if(!original||!validLink(problem.url)||problemIdentity(problem.url)!==original.identity)return true;
  const scratch:Pick<Workspace,'problems'>={problems:[]};
  const baseline=addTrackedProblem(scratch,{url:problem.url,title:original.title},null,list.createdAt).problem;
  return snapshot(problem)!==snapshot({...baseline,source:practiceImportSource});
 });
 state.revisionLists=state.revisionLists!.filter(candidate=>candidate.id!==id);
 return true;
}
