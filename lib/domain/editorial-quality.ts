import type {AttemptReview,Attempt,Workspace} from './types.ts';
import {learningAttempt} from './learning-evidence.ts';

export const editorialVersion=3;
export type EditorialIssue={level:string;message:string};

// Keep punctuation and identifiers while excluding comments and string contents.
// These checks catch incomplete output; they do not compile or grade C++.
function cppStructure(code:string){return code.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g,token=>token.startsWith('/')?' ':token[0]+' '+token[0]);}
function methods(code:string){const structure=cppStructure(code),result:{name:string;arity:number}[]=[];
 for(const match of structure.matchAll(/\b([A-Za-z_]\w*)\s*\(([^()]*)\)\s*(?:const\s*)?(?:noexcept\s*)?\{/g)){
  if(['if','for','while','switch','catch'].includes(match[1]))continue;
  // Commas inside template types do not separate parameters.
  let depth=0,arity=match[2].trim()&&match[2].trim()!=='void'?1:0;
  for(const c of match[2]){if(c==='<')depth++;else if(c==='>')depth--;else if(c===','&&depth===0)arity++;}
  result.push({name:match[1],arity});
 }return result;
}
function balanced(code:string){const stack:string[]=[],pairs:Record<string,string>={'}':'{',')':'(',']':'['};
 for(const c of cppStructure(code)){if('{(['.includes(c))stack.push(c);else if('})]'.includes(c)&&stack.pop()!==pairs[c])return false;}return stack.length===0;
}
export function cppReferenceIssues(code:string,submittedCode?:string){
 const issues:string[]=[];
 if(!code.trim())return ['C++ implementation is missing.'];
 if(/```|~~~/.test(code))issues.push('C++ contains Markdown fences.');
 if(/\b(?:TODO|FIXME|implement\s+(?:this|here)|your\s+code\s+here|placeholder)\b/i.test(code)||/(?:^|\n)\s*\.\.\.\s*(?:\n|$)/.test(code))issues.push('C++ contains an unfinished placeholder.');
 const structure=cppStructure(code),found=methods(code);
 if(!balanced(code))issues.push('C++ delimiters are incomplete.');
 if(!found.length)issues.push('C++ has no complete function implementation.');
 // A decimal search range built in a signed scalar needs an explicit capacity
 // guard. Otherwise a reference for an arbitrary-length string can overflow
 // before enumeration even starts. This is a conservative source check.
 if(/\b(?:string|std::string)\b/.test(structure))for(const match of structure.matchAll(/\b(int|long\s+long)\s+([A-Za-z_]\w*)\s*=\s*1\s*;/g)){
  const name=match[2],capacity=match[1]==='int'?9:18;
  if(new RegExp('\\b'+name+'\\s*\\*=\\s*10\\b').test(structure)&&!new RegExp('if\\s*\\(\\s*\\w+\\s*>\\s*(?:[1-9]'+(capacity>9?'|1[0-8]':'')+')\\s*\\)').test(structure))issues.push('C++ builds a decimal enumeration range in a signed integer without a safe digit bound; use string-based enumeration.');
 }
 for(const match of structure.matchAll(/\b(?:int|long\s+long|double|float|bool|string)\s+([A-Za-z_]\w*)\s*=/g)){
  const name=match[1],uses=[...structure.matchAll(new RegExp('\\b'+name+'\\b','g'))];
  if(uses.length>1&&uses.every(use=>/^\s*(?:=(?!=)|\+=|-=|\*=)/.test(structure.slice(use.index!+name.length))))issues.push(`C++ assigns ${name} but never reads it; check that the candidate-selection logic uses the computed result.`);
 }
 // A reference consisting only of a constant return is a stub. Guard returns
 // inside a real algorithm are permitted, as are literal strings in examples.
 if(/\{\s*(?:return\s+(?:[+-]?\d+|true|false|nullptr|"\s*"|'\s*'|\{\s*\})\s*;)?\s*\}/.test(structure)&&
    !/\b(?:for|while)\s*\(|\bif\s*\(|\b(?:sort|accumulate|lower_bound|upper_bound)\s*\(/.test(structure)&&
    found.length===1)issues.push('C++ is a constant-return or empty-function stub.');
 if(submittedCode){const expected=methods(submittedCode).filter(m=>m.name!=='main');
  if(expected.length&&!expected.some(m=>found.some(f=>f.name===m.name&&f.arity===m.arity)))issues.push('C++ does not match a captured problem function name and parameter count.');
 }
 return [...new Set(issues)];
}
export function editorialIssues(review:AttemptReview|undefined,submittedCode?:string):EditorialIssue[]{
 if(!review)return [{level:'Editorial',message:'Analysis has not been generated.'}];
 const issues:EditorialIssue[]=[],levels=['Brute','Better','Optimal'];
 if(review.editorial.length!==3||levels.some((level,i)=>review.editorial[i]?.level!==level))issues.push({level:'Editorial',message:'Brute, Better and Optimal must appear once, in order.'});
 if(review.editorial.filter(e=>e.relationship==='submitted').length>1)issues.push({level:'Editorial',message:'Only one approach can be labelled as your submitted solution.'});
 for(const entry of review.editorial){
  for(const field of ['intuition','explanation','walkthrough','time','space'] as const)if(!entry[field]?.trim())issues.push({level:entry.level,message:`${field==='walkthrough'?'Concrete dry run':field} is missing.`});
  if(/\bwait[,—]|\b(?:this method|this approach|this variant) (?:is incorrect|fails to|does not solve)/i.test(entry.walkthrough||''))issues.push({level:entry.level,message:'The dry run contains an unresolved correction or an admitted failure; provide a checked reference trace.'});
  // A real failed/stub submission is evidence and must stay inspectable. It must
  // never be passed off as a generated reference implementation.
  if(entry.relationship==='submitted'||entry.relationship==='previous'){
   if(!entry.cpp?.trim())issues.push({level:entry.level,message:'Captured C++ source is missing.'});
  }else for(const message of cppReferenceIssues(entry.cpp||'',submittedCode))issues.push({level:entry.level,message});
 }
 // Squares depend on digit values, not their positions. Flag the specific
 // causal claim without forbidding correct place-value tie-breaking prose.
 const reasoning=[review.summary,review.recallPrompt,...review.editorial.flatMap(e=>[e.approach,e.intuition||'',e.explanation])].join(' ');
 if(/sum of (?:the )?squares|squared[- ]digits/i.test(reasoning)&&/(?:higher[- ]place digits|higher place values).{0,50}(?:yield|contribut|weight).{0,40}(?:score|quadratic)|quadratic weight of higher[- ]place digits/i.test(reasoning))issues.push({level:'Editorial',message:'The explanation attributes score to digit positions. Separate the score rule from place-value tie-breaking.'});
 return issues;
}
export function needsEditorialRepair(attempt:Attempt){return !attempt.review||(attempt.review.schemaVersion||0)<2||editorialIssues(attempt.review).length>0;}
export function queueEditorialRepair(s:Workspace,attempt:Attempt,refresh=false){
 if(!learningAttempt(attempt)||!attempt.codeKey||(!refresh&&!needsEditorialRepair(attempt)))return undefined;
 let job=s.jobs.find(j=>j.kind==='analysis'&&j.payload.attemptId===attempt.id&&j.status!=='done');
 if(job){
  // Upgrade old incomplete-output jobs once. Repeated sync preserves retry
  // limits and quota/backoff waits for jobs already on this quality policy.
  if(job.payload.reviewVersion!==editorialVersion){job.payload.reviewVersion=editorialVersion;if(job.status==='failed'){job.attempts=0;job.status='pending';job.error=undefined;job.nextAt=new Date().toISOString();}}
 }else{job={id:crypto.randomUUID(),kind:'analysis',payload:{attemptId:attempt.id,reviewVersion:editorialVersion},status:'pending',attempts:0,nextAt:new Date().toISOString()};s.jobs.push(job);}
 return job;
}
