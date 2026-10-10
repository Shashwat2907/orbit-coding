import {endpoint,owner,json,HttpError} from '@/lib/server/http';
import {environment} from '@/lib/server/store';
import {problemIdentity} from '@/lib/domain/problem-history';
export async function GET(request:Request){return endpoint(async()=>{
 const user=await owner(request),provider=new URL(request.url).searchParams.get('provider')||'all';
 if(!['all','leetcode','codeforces'].includes(provider))throw new HttpError(400,'Unknown platform.');
 const db=environment().DB!,filter=provider==='all'?" AND json_extract(data,'$.provider') IN ('leetcode','codeforces')":" AND json_extract(data,'$.provider')=?",bindings=provider==='all'?[user]:[user,provider];
 const rows=await db.prepare(`SELECT json_extract(data,'$.problemUrl') AS url,json_extract(data,'$.verdict') AS verdict,json_extract(data,'$.timestamp') AS timestamp FROM attempts WHERE owner=?${filter}`).bind(...bindings).all<{url:string;verdict:string;timestamp:string}>();
 const activity:Record<string,number>={},solved=new Set<string>();let accepted=0,judged=0;
 const terminal=/^(accepted|ok|wrong answer|wrong_answer|time limit exceeded|time_limit_exceeded|runtime error|runtime_error|compilation error|compilation_error|memory limit exceeded|memory_limit_exceeded|presentation error|presentation_error)$/i;
 for(const a of rows.results){const time=new Date(a.timestamp);if(Number.isNaN(time.getTime()))continue;const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(time);activity[day]=(activity[day]||0)+1;if(terminal.test(a.verdict))judged++;if(/^(accepted|ok)$/i.test(a.verdict)){accepted++;solved.add(problemIdentity(a.url));}}
 const recent=await db.prepare(`SELECT data FROM attempts WHERE owner=?${filter} ORDER BY json_extract(data,'$.timestamp') DESC LIMIT 8`).bind(...bindings).all<{data:string}>();
 return json({provider,activity,submissions:rows.results.length,solved:solved.size,accepted,judged,observedAcceptance:judged?Math.round(accepted/judged*100):null,recent:recent.results.map(r=>JSON.parse(r.data)),coverage:'Captured/imported attempts only. Public LeetCode imports contain accepted submissions, so this is not your platform-wide acceptance rate.'});
});}
