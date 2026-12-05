import {problemTopics,platformProblem} from './problem-metadata.ts';
import {learningAttempt} from './learning-evidence.ts';
import {accepted,problemIdentity} from './problem-history.ts';
import {personalDifficulty} from './personal-difficulty.ts';
import {enrichCompanies,companyTags} from './company-tags.ts';
import type {Attempt,Problem} from './types';
export type TrackerFilter={kind:'problems'|'attempts';query:string;platform:string;status:string;difficulty:string;company:string;topic?:string;sort:string;offset:number;limit:number};
export function trackerPage(problems:Problem[],attempts:Attempt[],f:TrackerFilter){
 problems=structuredClone(problems);enrichCompanies(problems);
 // Multiple imports of the same canonical problem share one discovery row.
 // All source records remain saved; prefer the original sheet record as the journal.
 const unique=new Map<string,Problem>();for(const p of problems){const key=problemIdentity(p.url),old=unique.get(key);if(!old||p.sourceRow>0&&!(old.sourceRow>0))unique.set(key,p);}problems=[...unique.values()];
 attempts=attempts.filter(learningAttempt);
 const grouped=new Map<string,Attempt[]>();for(const a of attempts){const key=problemIdentity(a.problemUrl);grouped.set(key,[...(grouped.get(key)||[]),a]);}
 const enriched=problems.map(p=>{const history=(grouped.get(problemIdentity(p.url))||[]).slice().sort((a,b)=>b.timestamp.localeCompare(a.timestamp)||b.id.localeCompare(a.id));return {...p,companies:[...(p.companies||[]),...companyTags(p.url)].filter((c,i,all)=>all.findIndex(v=>v.name===c.name)===i),latest:history[0],latestSolve:history.find(accepted),attemptCount:history.length};});
 const matches=(p:typeof enriched[number])=>(f.platform==='all'||problemIdentity(p.url).startsWith(f.platform+':'))&&(!f.difficulty||personalDifficulty(p)===f.difficulty)&&(!f.company||p.companies.some(c=>c.name===f.company))&&(!f.topic||problemTopics(p).some(t=>t.toLowerCase()===f.topic!.toLowerCase()))&&(!f.query||(p.title+' '+problemTopics(p).join(' ')+' '+p.pattern+' '+p.companies.map(c=>c.name).join(' ')).toLowerCase().includes(f.query.toLowerCase()));
 const problemSet=new Set(enriched.filter(matches).map(p=>problemIdentity(p.url)));
 let records:any[];
 if(f.kind==='attempts')records=attempts.filter(a=>problemSet.has(problemIdentity(a.problemUrl))&&(f.status==='all'||f.status==='solved'&&accepted(a)||f.status==='unsolved'&&!accepted(a)||f.status==='revision'&&a.practice==='revision'||f.status==='source'&&!!a.codeKey)).map(a=>({...a,problemId:enriched.find(p=>problemIdentity(p.url)===problemIdentity(a.problemUrl))?.id})).sort((a,b)=>b.timestamp.localeCompare(a.timestamp)||b.id.localeCompare(a.id));
 else records=enriched.filter(p=>matches(p)&&(f.status==='all'||f.status==='solved'&&!!p.latestSolve||f.status==='unsolved'&&!p.latestSolve||f.status==='revision'&&p.revision==='Yes'||f.status==='source'&&!!p.latest?.codeKey)).sort((a,b)=>f.sort==='title'?a.title.localeCompare(b.title):(f.sort==='solved'?(b.latestSolve?.timestamp||'').localeCompare(a.latestSolve?.timestamp||''):(b.latest?.timestamp||b.trackedAt||'').localeCompare(a.latest?.timestamp||a.trackedAt||''))||a.title.localeCompare(b.title));
 return {kind:f.kind,records:records.slice(f.offset,f.offset+f.limit),total:records.length,next:f.offset+f.limit<records.length?f.offset+f.limit:null,topics:[...new Set(enriched.flatMap(problemTopics))].sort((a,b)=>a.localeCompare(b)),metadataPending:problems.filter(p=>{try{platformProblem(p.url);return !p.platformMetadata||p.platformMetadata.status==='unavailable';}catch{return false;}}).length,companies:[...new Set(enriched.flatMap(p=>p.companies.map(c=>c.name)))].sort(),difficulties:[...new Set(problems.map(personalDifficulty))].sort()};
}
