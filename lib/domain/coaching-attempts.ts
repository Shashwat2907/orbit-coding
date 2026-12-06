import {learningAttempt} from './learning-evidence.ts';
import {accepted,problemIdentity} from './problem-history.ts';
import {problemTopics} from './problem-metadata.ts';
import type {Attempt,Workspace} from './types.ts';

const order=(a:Attempt,b:Attempt)=>Date.parse(a.timestamp)-Date.parse(b.timestamp)||a.id.localeCompare(b.id);
const words=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const isFinished=(a:Attempt)=>learningAttempt(a)&&Number.isFinite(Date.parse(a.timestamp))&&!/^(?:testing|submitted|pending|judging)$/i.test(a.verdict);

export function topicCoachingAttempts(s:Pick<Workspace,'attempts'|'problems'>,question:string){
 const text=words(question);
 if(!/\b(?:what changed|compar\w*|differ\w*|review|look at|happened)\b/.test(text))return;
 const requested=text.match(/\bmy (?:saved |recent |past |previous )?(?:attempts|submissions|solves) (?:in|on|for|with) (.+)$/)?.[1];
 if(!requested)return;
 const label=words(requested.replace(/\b(?:questions|problems|attempts|submissions|solves|please)\b.*$/,''));
 if(!label)return;
 const rowsByProblem=new Map<string,Attempt[]>();
 for(const attempt of s.attempts){
  if(!isFinished(attempt))continue;
  const key=problemIdentity(attempt.problemUrl),rows=rowsByProblem.get(key);
  if(rows)rows.push(attempt);
  else rowsByProblem.set(key,[attempt]);
 }
 const results=[];
 const seen=new Set<string>();
 for(const problem of s.problems){
  const key=problemIdentity(problem.url);
  if(seen.has(key)||!problemTopics(problem).some(topic=>words(topic)===label))continue;
  const attempts=rowsByProblem.get(key);
  if(!attempts?.length)continue;
  seen.add(key);
  attempts.sort(order);
  results.push({problem,attempts:attempts.slice(-3),total:attempts.length});
 }
 results.sort((a,b)=>order(b.attempts.at(-1)!,a.attempts.at(-1)!));
 return {label:label.slice(0,80),matches:results.slice(0,3)};
}

export function recentCoachingSolve(s:Pick<Workspace,'attempts'|'problems'>,question:string){
 const text=words(question);
 if(!/\b(?:what changed|compar\w*|differ\w*|review|look at|happened)\b/.test(text)||!/\bmy\b/.test(text))return;
 if(!/\b(?:recent|latest|last|most recent) (?:codeforces |leet\s?code )?(?:accepted )?(?:solve|solved problem|accepted submission)\b/.test(text))return;
 const codeforces=/\bcodeforces\b/.test(text),leetcode=/\bleet\s?code\b/.test(text);
 if(codeforces===leetcode)return;
 const provider=codeforces?'codeforces':'leetcode',label=codeforces?'Codeforces':'LeetCode';
 const rows=s.attempts.filter(a=>a.provider===provider&&isFinished(a)&&problemIdentity(a.problemUrl).startsWith(provider+':'));
 const solve=rows.filter(accepted).sort(order).at(-1);
 if(!solve)return {label,attempts:[]};
 const key=problemIdentity(solve.problemUrl),problem=s.problems.find(p=>problemIdentity(p.url)===key);
 const attempts=rows.filter(a=>problemIdentity(a.problemUrl)===key&&Date.parse(a.timestamp)<=Date.parse(solve.timestamp)).sort(order);
 const end=attempts.indexOf(solve)+1;
 const earlierAcceptance=attempts.slice(0,end-1).findLastIndex(accepted);
 return {label,context:{problemUrl:solve.problemUrl,title:problem?.title||solve.title,statement:problem?.statement},attempts:attempts.slice(Math.max(earlierAcceptance+1,end-3),end),total:end-earlierAcceptance-1};
}
