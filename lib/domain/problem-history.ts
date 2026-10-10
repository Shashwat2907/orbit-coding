import type {Attempt} from './types.ts';

/** A platform problem identity is independent of submission/editor URLs. */
export function problemIdentity(value:string):string {
  try {
    const u=new URL(value), host=u.hostname.toLowerCase().replace(/^www\./,'');
    const lc=u.pathname.match(/^\/problems\/([^/]+)/);
    if(host==='leetcode.com'&&lc)return `leetcode:${lc[1].toLowerCase()}`;
    const cf=u.pathname.match(/^\/(?:contest|gym)\/(\d+)\/problem\/([a-z0-9]+)/i)||u.pathname.match(/^\/problemset\/problem\/(\d+)\/([a-z0-9]+)/i);
    if(host==='codeforces.com'&&cf)return `codeforces:${cf[1]}:${cf[2].toUpperCase()}`;
    return host+u.pathname.replace(/\/$/,'');
  }catch{return value.trim().toLowerCase();}
}
export const accepted=(a:Attempt)=>/^(accepted|ok)$/i.test(a.verdict);
export type WorkPeriod={id:string;label:string;basis:'recorded session'|'recorded task'|'inferred gap';attempts:Attempt[]};
export function workPeriods(attempts:Attempt[]):WorkPeriod[]{
  const sorted=attempts.slice().sort((a,b)=>a.timestamp.localeCompare(b.timestamp)||a.id.localeCompare(b.id));
  const periods:WorkPeriod[]=[];
  for(const attempt of sorted){
    const last=periods.at(-1),previous=last?.attempts.at(-1);
    const identity=attempt.sessionId||attempt.taskId;
    const basis=attempt.sessionId?'recorded session':attempt.taskId?'recorded task':'inferred gap';
    const same=previous&&(identity ? last?.id===identity : last?.basis==='inferred gap'&&Date.parse(attempt.timestamp)-Date.parse(previous.timestamp)<6*3600_000);
    if(same)last!.attempts.push(attempt);
    else periods.push({id:identity||attempt.id,label:`Work period ${periods.length+1}`,basis,attempts:[attempt]});
  }
  return periods;
}
export type ProblemFinding={id:string;category:'Debugging'|'Efficiency'|'Recall'|'Coverage';title:string;observation:string;nextStep:string;uncertainty:string;evidenceIds:string[]};
export function problemFindings(attempts:Attempt[]):ProblemFinding[]{
  const periods=workPeriods(attempts), findings:ProblemFinding[]=[];
  for(const p of periods){
    const firstAccepted=p.attempts.findIndex(accepted);
    const failures=p.attempts.filter(a=>/wrong answer|time limit|runtime error|compilation error/i.test(a.verdict.replace(/_/g,' ')));
    if(firstAccepted>0){const prior=p.attempts.slice(0,firstAccepted),a=p.attempts[firstAccepted];findings.push({id:'recovery-'+a.id,category:'Debugging',title:`Accepted after ${firstAccepted+1} observed submissions`,observation:`Earlier verdicts: ${[...new Set(prior.map(x=>x.verdict))].join(', ')}.`,nextStep:'Explain the change that fixed the failure, then keep its smallest test case in your notes.',uncertainty:'This counts captured attempts in this work period. Missing attempts and assistance may change the interpretation.',evidenceIds:[...prior,a].map(x=>x.id)});}
    const tle=failures.filter(a=>/time limit/i.test(a.verdict.replace(/_/g,' ')));
    if(tle.length>=2)findings.push({id:'efficiency-'+p.id,category:'Efficiency',title:'Repeated time-limit verdicts',observation:`${tle.length} captured submissions exceeded the limit in this work period.`,nextStep:'Estimate the worst-case operation count before the next edit. Compare it with the constraints, then inspect repeated work.',uncertainty:'A time limit does not identify the algorithm or prove the complexity is wrong; code review is required.',evidenceIds:tle.map(a=>a.id)});
  }
  const missing=attempts.filter(a=>!a.codeKey);
  if(missing.length)findings.push({id:'source-coverage',category:'Coverage',title:`${missing.length} submission sources missing`,observation:'These verdicts were imported without submitted code.',nextStep:'Enable source capture in the extension for future attempts. Earlier code needs an authenticated source import.',uncertainty:'No strategy change or editor replay can be inferred from a verdict alone.',evidenceIds:missing.map(a=>a.id)});
  return findings;
}
