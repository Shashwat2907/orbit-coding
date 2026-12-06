import {learningAttempt} from './learning-evidence.ts';
import {accepted,problemIdentity} from './problem-history.ts';
import type {Attempt,Workspace} from './types.ts';

const order=(a:Attempt,b:Attempt)=>Date.parse(a.timestamp)-Date.parse(b.timestamp)||a.id.localeCompare(b.id);

export function recentCoachingSolve(s:Pick<Workspace,'attempts'|'problems'>,question:string){
 const text=question.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 if(!/\b(?:what changed|compar\w*|differ\w*|review|look at|happened)\b/.test(text)||!/\bmy\b/.test(text))return;
 if(!/\b(?:recent|latest|last|most recent) (?:codeforces |leet\s?code )?(?:accepted )?(?:solve|solved problem|accepted submission)\b/.test(text))return;
 const codeforces=/\bcodeforces\b/.test(text),leetcode=/\bleet\s?code\b/.test(text);
 if(codeforces===leetcode)return;
 const provider=codeforces?'codeforces':'leetcode',label=codeforces?'Codeforces':'LeetCode';
 const rows=s.attempts.filter(a=>a.provider===provider&&learningAttempt(a)&&Number.isFinite(Date.parse(a.timestamp))&&problemIdentity(a.problemUrl).startsWith(provider+':')&&!/^(?:testing|submitted|pending|judging)$/i.test(a.verdict));
 const solve=rows.filter(accepted).sort(order).at(-1);
 if(!solve)return {label,attempts:[]};
 const key=problemIdentity(solve.problemUrl),problem=s.problems.find(p=>problemIdentity(p.url)===key);
 const attempts=rows.filter(a=>problemIdentity(a.problemUrl)===key&&Date.parse(a.timestamp)<=Date.parse(solve.timestamp)).sort(order);
 const end=attempts.indexOf(solve)+1;
 const earlierAcceptance=attempts.slice(0,end-1).findLastIndex(accepted);
 return {label,context:{problemUrl:solve.problemUrl,title:problem?.title||solve.title,statement:problem?.statement},attempts:attempts.slice(Math.max(earlierAcceptance+1,end-3),end),total:end-earlierAcceptance-1};
}
