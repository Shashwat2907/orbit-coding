import {z} from 'zod';
import type {Attempt,Problem} from './types.ts';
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
 return [`## Evidence & limits\n\n${r.uncertainty}\n\nReference implementations are generated candidates, not graded solutions. Optimality is unverified unless supported by the problem constraints.`, `## Your approach\n\n${r.summary}`, ...r.editorial.map(e=>`## ${e.level==='Optimal'?'Optimal candidate':e.level} — ${e.approach}\n\n${e.relationship==='submitted'?'Based on your submission':e.relationship==='previous'?'Based on your earlier attempt':missingStatement||e.relationship==='unverified'?'Generated reference approach · unverified':'Generated reference approach'}\n\n### Intuition\n\n${supported(e.intuition||e.explanation)}\n\n### How it works\n\n${supported(e.explanation)}\n\nTime: ${e.time} · Space: ${e.space}${e.cpp?'\n\n### C++\n\n```cpp\n'+e.cpp+'\n```':'\n\nC++ generation is pending for this earlier review.'}${e.walkthrough?'\n\n### Trace\n\n'+supported(e.walkthrough):''}`),...(r.changes.length?[`## Changes worth keeping\n\n${r.changes.map(c=>`### ${c.category}\n\n${c.observation}\n\n${c.evidence}\n\nNext step: ${c.nextStep}`).join('\n\n')}`]:[]),`## Recall check\n\n${r.recallPrompt}`,`## Validation status\n\nGenerated reference code has not been executed or independently graded.`].join('\n\n');
}
