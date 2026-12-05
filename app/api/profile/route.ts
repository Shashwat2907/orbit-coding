import {mergedActivity,providerProfile} from '@/lib/domain/profile';
import {endpoint,owner,json,HttpError} from '@/lib/server/http';
import {readProfile} from '@/lib/server/learning-reads';
import type {ProfileProvider} from '@/lib/server/learning-read-types';
import {problemIdentity} from '@/lib/domain/problem-history';
export async function GET(request:Request){return endpoint(async()=>{
 const user=await owner(request),provider=new URL(request.url).searchParams.get('provider')||'all';
 if(!['all','leetcode','codeforces'].includes(provider))throw new HttpError(400,'Unknown platform.');
 const data=await readProfile(user,provider as ProfileProvider);
 const captured:Record<string,Record<string,number>>={leetcode:{},codeforces:{}},solved=new Set<string>(),platformSolves:Record<string,Set<string>>={leetcode:new Set(),codeforces:new Set()};let accepted=0,judged=0,submissions=0;
 const terminal=/^(accepted|ok|wrong answer|wrong_answer|time limit exceeded|time_limit_exceeded|runtime error|runtime_error|compilation error|compilation_error|memory limit exceeded|memory_limit_exceeded|presentation error|presentation_error)$/i;
 for(const a of data.attempts){const time=new Date(a.timestamp);if(Number.isNaN(time.getTime()))continue;const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(time);captured[a.provider][day]=(captured[a.provider][day]||0)+1;const selected=provider==='all'||a.provider===provider;if(selected){submissions++;if(terminal.test(a.verdict))judged++;}if(/^(accepted|ok)$/i.test(a.verdict)){if(selected){accepted++;solved.add(problemIdentity(a.url));}platformSolves[a.provider].add(problemIdentity(a.url));}}
 const reported={leetcode:providerProfile(data.connections.find(c=>c.id==='leetcode')).calendar||{},codeforces:{}};const activity=mergedActivity(captured,reported,provider);
 return json({provider,activity,platformSolves:{leetcode:platformSolves.leetcode.size,codeforces:platformSolves.codeforces.size},submissions,solved:solved.size,accepted,judged,observedAcceptance:judged?Math.round(accepted/judged*100):null,recent:data.recent,coverage:'Calendar uses provider daily totals where available and captured attempts otherwise, without adding overlapping sources. LeetCode calendar dates follow the provider; captured events use Asia/Kolkata. Recent work and observed solves come from captured/imported attempts; acceptance coverage is incomplete.'});
});}
