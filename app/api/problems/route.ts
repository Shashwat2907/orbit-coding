import {endpoint,owner,json,HttpError} from '@/lib/server/http';
import {readCode} from '@/lib/server/store';
import {problemFindings,workPeriods} from '@/lib/domain/problem-history';
import {readJournal,readJournalSource} from '@/lib/server/learning-reads';
import {practiceKind} from '@/lib/domain/learning-queue';
import {learningAttempt,learningMessages} from '@/lib/domain/learning-evidence';
import {enrichCompanies,companyTags} from '@/lib/domain/company-tags';
import {solveTiming} from '@/lib/domain/solve-timing';


// Problem history has its own paginated read; it does not depend on the dashboard's recent-record limit.
export async function GET(request:Request){return endpoint(async()=>{
  const user=await owner(request),q=new URL(request.url).searchParams,id=q.get('id');
  if(!id)throw new HttpError(400,'Choose a problem.');
  const selected=q.get('attempt');
  const source=async(key?:string)=>{try{return {code:await readCode(user,key),unavailable:false};}catch{return {code:'',unavailable:true};}};
  if(q.get('source')==='only'){
    if(!selected)throw new HttpError(400,'Choose a submission.');
    const attempt=await readJournalSource(user,id,selected);
    if(!attempt?.codeKey||!learningAttempt(attempt))throw new HttpError(404,'Source is unavailable for this submission.');
    const {code,unavailable}=await source(attempt.codeKey);
    return json({attemptId:attempt.id,code,codeUnavailable:unavailable||!code.trim()});
  }
  const offset=Number(q.get('offset')||0),limit=Number(q.get('limit')||100);if(!Number.isSafeInteger(offset)||offset<0)throw new HttpError(400,'Invalid history offset.');if(!Number.isSafeInteger(limit)||limit<1||limit>500)throw new HttpError(400,'Choose a history page of at most 500 attempts.');
  const data=await readJournal(user,id);if(!data)throw new HttpError(404,'Problem not found.');
  const {problem,associatedIds:ids}=data;enrichCompanies([problem]);
  const rows=data.attempts.filter(learningAttempt);
  for(const a of rows)a.practice=practiceKind(a,rows,data.tasks);
  rows.sort((a,b)=>b.timestamp.localeCompare(a.timestamp)||b.id.localeCompare(a.id));
  for(const a of rows){if(Date.parse(a.timestamp)<Date.now()-89*86400_000)continue;const timing=solveTiming(a,rows,data.timing);if(timing)a.timing=timing;}
  const tags=companyTags(problem.url);if(tags.length)problem.companies=tags;
  const current=selected?rows.find(a=>a.id===selected):undefined;
  if(selected&&!current)throw new HttpError(404,'Attempt does not belong to this problem.');
  let comparison=null;
  if(current){
    const earlier=rows.slice(rows.indexOf(current)+1),previous=current.review?.comparedTo?earlier.find(a=>a.id===current.review!.comparedTo&&a.codeKey):earlier.find(a=>a.codeKey);
    const code=await source(current.codeKey),prior=previous?await source(previous.codeKey):null;
    // Keep history/notes/editorials usable while old evidence is unavailable.
    // Never render a failed previous read as an empty source and a fictitious diff.
    comparison={referenceMissing:Boolean(current.review?.comparedTo&&!previous)||Boolean(prior?.unavailable),attempt:current,
      code:code.code,codeUnavailable:code.unavailable,previous:prior?.unavailable?null:previous||null,previousCode:prior?.unavailable?null:prior?.code??null};
  }
  const relevant=new Set([id,...rows.map(a=>a.id)]);
  const insights=data.insights.filter(i=>i.evidenceIds.some(e=>relevant.has(e))&&(!i.id.startsWith('analysis-')||rows.some(a=>i.id==='analysis-'+a.id)));
  const messages=learningMessages(data.messages);
  const analysis=data.jobs.filter(j=>typeof j.payload.attemptId==='string'&&ids.includes(j.payload.attemptId));
  return json({associationConflicts:data.associationConflicts,analysis,problem,messages,editingPeriods:data.editingPeriods,attempts:rows.slice(offset,offset+limit),total:rows.length,next:offset+limit<rows.length?offset+limit:null,periods:workPeriods(rows).map(p=>({...p,attempts:p.attempts.map(a=>a.id)})),findings:problemFindings(rows),insights,comparison,replay:{status:data.editingPeriods?'captured':'not_captured',retentionDays:90},coverage:{code:rows.filter(a=>a.codeKey).length,accepted:rows.filter(a=>/^(accepted|ok)$/i.test(a.verdict)).length}});
});}
