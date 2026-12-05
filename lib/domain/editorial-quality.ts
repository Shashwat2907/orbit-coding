import type {AttemptReview,Attempt,Workspace} from './types.ts';
import {learningAttempt} from './learning-evidence.ts';

export const editorialVersion=4;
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
 if(/\\[nr]/.test(structure))issues.push('C++ contains escaped line breaks outside a string; return real newlines.');
 // A one-off increment identifier absent everywhere else is a common
 // truncated/typo reference. Leave counters declared elsewhere untouched.
 for(const loop of structure.matchAll(/for\s*\(\s*(?:int|size_t|long\s+long|auto)\s+([A-Za-z_]\w*)\s*=[^;]*;[^;]*;\s*(?:\+\+([A-Za-z_]\w*)|([A-Za-z_]\w*)\+\+)\s*\)/g)){
  const counter=loop[2]||loop[3];
  if(counter!==loop[1]&&[...structure.matchAll(new RegExp('\\b'+counter+'\\b','g'))].length===1)issues.push(`C++ loop declares ${loop[1]} but increments ${counter}, which is not defined elsewhere in the implementation.`);
 }
 // Check a closed class at the end of a reference. Balanced braces alone do
 // not catch a missing class terminator. Avoid parsing general declarations.
 for(const match of structure.matchAll(/\b(?:class|struct)\s+[A-Za-z_]\w*[^;{]*\{/g)){
  let depth=1,end=match.index!+match[0].length;
  for(;end<structure.length&&depth;end++){if(structure[end]==='{')depth++;else if(structure[end]==='}')depth--;}
  if(depth===0&&!structure.slice(end).trim())issues.push('C++ class or struct is missing its terminating semicolon.');
 }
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
// Deliberately narrow comparison: one common variable, polynomial/log bounds.
// Multi-variable, summed, exponential and ambiguous prose bounds are not ordered.
function growth(text:string){
 const terms=[...text.matchAll(/O\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)];
 if(terms.length!==1)return null;
 const v=terms[0][1].toLowerCase().replace(/\s|[|()]/g,'').replaceAll('²','^2').replaceAll('³','^3');
 if(v==='1')return {variable:'',degree:0,log:0};
 let m=v.match(/^log([a-z])$/);if(m)return {variable:m[1],degree:0,log:1};
 m=v.match(/^([a-z])(?:\^([1-9]))?$/);if(m)return {variable:m[1],degree:Number(m[2]||1),log:0};
 m=v.match(/^([a-z])log\1$/);return m?{variable:m[1],degree:1,log:1}:null;
}
export function editorialOrderingIssues(review:AttemptReview):EditorialIssue[]{
 const issues:EditorialIssue[]=[];
 for(let i=0;i<review.editorial.length;i++){
  const entry=review.editorial[i],current=growth(entry.time);
  if(!current)continue;
  if(/\bquadratic\s+(?:search|scan|enumeration|algorithm|approach)\b/i.test(entry.approach)&&current.degree<2)issues.push({level:entry.level,message:'The approach title claims quadratic work but its stated time bound is lower. Reconcile the title, code and complexity.'});
  for(let j=0;j<i;j++){
   const earlier=review.editorial[j],before=growth(earlier.time);
   if(!before||(before.variable&&current.variable&&before.variable!==current.variable))continue;
   if(current.degree>before.degree||current.degree===before.degree&&current.log>before.log){issues.push({level:entry.level,message:`${entry.level} has a worse stated time bound than ${earlier.level} for the same input variable. Order the reference methods consistently; do not force the captured solution into the Optimal slot.`});break;}
  }
 }
 return issues;
}
export function editorialIssues(review:AttemptReview|undefined,submittedCode?:string):EditorialIssue[]{
 if(!review)return [{level:'Editorial',message:'Analysis has not been generated.'}];
 const issues:EditorialIssue[]=editorialOrderingIssues(review),levels=['Brute','Better','Optimal'];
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
