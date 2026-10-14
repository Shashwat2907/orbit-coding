import {z} from 'zod';
import type {Attempt,Problem} from './types.ts';
import {editorialIssues} from './editorial-quality.ts';
export const editorialEdit=z.object({attemptId:z.string().min(1).max(200),text:z.string().max(60000),expectedVersion:z.number().int().nonnegative()});
export function saveEditorial(problem:Problem,edit:z.infer<typeof editorialEdit>,at=new Date().toISOString()){
 const current=problem.editorialEdits?.[edit.attemptId];
 if((current?.version||0)!==edit.expectedVersion)throw new Error('This editorial changed on another device. Your draft was not overwritten.');
 problem.editorialEdits={...problem.editorialEdits,[edit.attemptId]:{text:edit.text,version:edit.expectedVersion+1,updatedAt:at}};
}
export function editorialText(attempt:Attempt){
 const r=attempt.review;if(!r)return '';
 const missingStatement=/(?:statement|constraints).*(?:unavailable|not captured)/i.test(r.uncertainty);
 const supported=(value:string)=>missingStatement?value.split(/(?<=[.!?])\s+/).map(sentence=>/absolute(?:ly)? optimal|tightest theoretical bound|globally optimal/i.test(sentence)?'Global optimality remains unverified without the statement and constraints.':sentence).join(' '):value;
 const bound=(text:string)=>text.match(/O\s*\([^)]*\)/g)?.map(v=>v.replace(/\s/g,'')).join('+');
 const issues=editorialIssues(r),betterBound=bound(r.editorial[1]?.time||''),sameBound=Boolean(betterBound&&betterBound===bound(r.editorial[2]?.time||''));
 return [`## Evidence & limits\n\n${r.uncertainty}\n\n${r.referenceSource?'Reference methods use a reviewed local explanation. [Problem statement and constraints]('+r.referenceSource+').':'Reference implementations are generated candidates, not graded solutions. Optimality is unverified unless supported by the problem constraints.'}`, `## Your approach\n\n${r.summary}`, ...r.editorial.map(e=>{
  const incomplete=issues.some(i=>i.level===e.level&&i.message.startsWith('C++'));
  return `## ${e.level==='Optimal'?'Optimal candidate':e.level} — ${e.approach}\n\n${e.relationship==='submitted'?'Based on your submission':e.relationship==='previous'?'Based on your earlier attempt':r.referenceSource?'Reviewed reference approach':missingStatement||e.relationship==='unverified'?'Generated reference approach · unverified':'Generated reference approach'}${e.level==='Better'&&sameBound?'\n\nBetter and Optimal report the same time bound here. Compare their implementation and reasoning; the labels do not establish a speed improvement.':''}\n\n### Intuition\n\n${supported(e.intuition||e.explanation)}\n\n### How it works\n\n${supported(e.explanation)}\n\nTime: ${e.time} · Space: ${e.space}${incomplete?'\n\n**Implementation incomplete.** This generated code failed the completeness checks and is awaiting repair.':e.cpp?'\n\n### C++\n\n```cpp\n'+e.cpp+'\n```':'\n\nC++ generation is pending for this earlier review.'}${e.walkthrough?'\n\n### Trace\n\n'+supported(e.walkthrough):''}`;
 }),...(r.changes.length?[`## Changes worth keeping\n\n${r.changes.map(c=>`### ${c.category}\n\n${c.observation}\n\n${c.evidence}\n\nNext step: ${c.nextStep}`).join('\n\n')}`]:[]),`## Recall check\n\n${r.recallPrompt}`,`## Validation status\n\n${issues.length?'This draft has incomplete sections. Completeness checks cannot prove correctness.':'Completeness checks cannot prove correctness.'} ${r.referenceSource?'Reviewed references are matched only to recognised code. Orbit does not execute or grade code during normal analysis.':'Generated reference code has not been executed or independently graded.'}`].join('\n\n');
}
