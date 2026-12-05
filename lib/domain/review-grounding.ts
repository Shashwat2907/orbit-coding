import type {AttemptReview} from './types.ts';
const normalize=(s:string)=>s.replace(/\r\n?/g,'\n').trim();
const spaces=(s:string)=>s.replace(/\s+/g,' ').trim();
/** Checks quoted source and comparison availability; it does not verify an algorithm. */
export function groundReview<T extends Pick<AttemptReview,'classification'|'summary'|'changes'|'uncertainty'>>(review:T,current:string,previous:string|null,truncated=false):T&{grounding:NonNullable<AttemptReview['grounding']>}{
 const value=structuredClone(review),limits:string[]=[];let withheld=0,matched=0;
 const sources=[spaces(current),...(previous===null?[]:[spaces(previous)])];
 if(previous===null){value.classification='baseline';value.summary=review.classification==='baseline'&&!/\b(?:previous|earlier|improved|improvement|transitioned|replaced|fixed|pivot)\b/i.test(review.summary)?'First captured source baseline. '+review.summary:'First captured source baseline. No earlier source is available to establish a fix, method pivot or improvement.';withheld=value.changes.length;value.changes=[];limits.push('No earlier captured source is available; changes and improvement cannot be established.');}
 else if(normalize(current)===normalize(previous)){value.classification='unchanged';withheld=value.changes.length;value.changes=[];value.summary='The captured source is unchanged from the compared attempt. A new verdict or runtime alone does not establish an improved method.';}
 else{
  value.changes=value.changes.filter(change=>{const quoted=[...change.evidence.matchAll(/```(?:\w+)?\n([\s\S]*?)```|`([^`]+)`|"([^"\n]{8,})"/g)].map(m=>spaces(m[1]||m[2]||m[3])).filter(s=>s.length>=8),snippets=quoted.length?quoted:[spaces(change.evidence)];const supported=snippets.every(q=>q.length>=8&&sources.some(code=>code.includes(q)));const distinguishing=snippets.some(q=>sources.filter(code=>code.includes(q)).length===1);if(!supported||!distinguishing){withheld++;return false;}matched+=snippets.length;return true;});
  if(!value.changes.length||value.classification==='unchanged'){value.classification='uncertain';limits.push('A source difference exists, but its meaning needs a supported comparison.');}
 }
 if(withheld&&previous!==null&&normalize(current)!==normalize(previous))value.summary='Source changed, but unsupported generated claims were withheld. Inspect the retained quotes and compare the attempts before drawing a conclusion.';
 if(withheld)limits.push(`${withheld} unsupported change claim(s) were withheld. Quoted snippets must match captured source and include an actual source difference.`);
 if(truncated){value.classification=previous===null?'baseline':'uncertain';limits.push('The model saw truncated source; whole-program correctness and complexity remain unverified.');}
 limits.push('Matching a code quote does not verify the explanation. Generated references and traces are unexecuted.');
 value.uncertainty=[...limits,value.uncertainty].join(' ');return {...value,grounding:{version:1,matchedQuotes:matched,withheldChanges:withheld,limits}};
}
