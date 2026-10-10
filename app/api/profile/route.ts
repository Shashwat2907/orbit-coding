import {mergedActivity,providerProfile} from '@/lib/domain/profile';
import {endpoint,owner,json,HttpError} from '@/lib/server/http';
import {load,environment} from '@/lib/server/store';
import {problemIdentity} from '@/lib/domain/problem-history';
export async function GET(request:Request){return endpoint(async()=>{
 const user=await owner(request),provider=new URL(request.url).searchParams.get('provider')||'all';
 if(!['all','leetcode','codeforces'].includes(provider))throw new HttpError(400,'Unknown platform.');
 const db=environment().DB!,filter=provider==='all'?" AND json_extract(data,'$.provider') IN ('leetcode','codeforces')":" AND json_extract(data,'$.provider')=?",bindings=provider==='all'?[user]:[user,provider];
 const rows=await db.prepare(`SELECT json_extract(data,'$.provider') AS provider,json_extract(data,'$.problemUrl') AS url,json_extract(data,'$.verdict') AS verdict,json_extract(data,'$.timestamp') AS timestamp FROM attempts WHERE owner=? AND json_extract(data,'$.provider') IN ('leetcode','codeforces')`).bind(user).all<{provider:string;url:string;verdict:string;timestamp:string}>();
 const captured:Record<string,Record<string,number>>={leetcode:{},codeforces:{}},solved=new Set<string>(),platformSolves:Record<string,Set<string>>={leetcode:new Set(),codeforces:new Set()};let accepted=0,judged=0,submissions=0;
 const terminal=/^(accepted|ok|wrong answer|wrong_answer|time limit exceeded|time_limit_exceeded|runtime error|runtime_error|compilation error|compilation_error|memory limit exceeded|memory_limit_exceeded|presentation error|presentation_error)$/i;
 for(const a of rows.results){const time=new Date(a.timestamp);if(Number.isNaN(time.getTime()))continue;const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(time);captured[a.provider][day]=(captured[a.provider][day]||0)+1;const selected=provider==='all'||a.provider===provider;if(selected){submissions++;if(terminal.test(a.verdict))judged++;}if(/^(accepted|ok)$/i.test(a.verdict)){if(selected){accepted++;solved.add(problemIdentity(a.url));}platformSolves[a.provider].add(problemIdentity(a.url));}}
 const recent=await db.prepare(`SELECT data FROM attempts WHERE owner=?${filter} ORDER BY json_extract(data,'$.timestamp') DESC LIMIT 8`).bind(...bindings).all<{data:string}>();
 const workspace=await load(user),reported={leetcode:providerProfile(workspace.connections.find(c=>c.id==='leetcode')).calendar||{},codeforces:{}};const activity=mergedActivity(captured,reported,provider);
 return json({provider,activity,platformSolves:{leetcode:platformSolves.leetcode.size,codeforces:platformSolves.codeforces.size},submissions,solved:solved.size,accepted,judged,observedAcceptance:judged?Math.round(accepted/judged*100):null,recent:recent.results.map(r=>JSON.parse(r.data)),coverage:'Calendar uses provider daily totals where available and captured attempts otherwise, without adding overlapping sources. LeetCode calendar dates follow the provider; captured events use Asia/Kolkata. Recent work and observed solves come from captured/imported attempts; acceptance coverage is incomplete.'});
});}
