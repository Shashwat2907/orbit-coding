export const aiLimits={coaching:80,transcription:80,speech:80,analysis:30};
const kinds=Object.keys(aiLimits);
export function aiUsage(usage,date){
 if(usage.date!==date)return {date,count:0,legacy:0,operations:Object.fromEntries(kinds.map(k=>[k,0]))};
 const operations=Object.fromEntries(kinds.map(k=>[k,usage.operations?.[k]||0]));
 // Historical shared requests have no trustworthy operation label. Preserve
 // them and conservatively charge them to coaching until the next daily reset.
 return {...usage,operations,legacy:usage.legacy??Math.max(0,usage.count-Object.values(operations).reduce((a,b)=>a+b,0))};
}
export function aiAvailable(usage,kind,date){const u=aiUsage(usage,date);return u.operations[kind]+(kind==='coaching'?u.legacy:0)<aiLimits[kind];}
export function useAi(usage,kind,date){
 if(!aiAvailable(usage,kind,date))throw new Error('Daily '+kind+' allowance is used.');
 const u=aiUsage(usage,date);u.operations[kind]++;u.count++;return u;
}
export function mergeAiUsage(base,observed,current){
 if(observed.date!==current.date)return JSON.stringify(base)===JSON.stringify(current)?observed:current;
 const c=aiUsage(current,current.date),o=aiUsage(observed,current.date),b=aiUsage(base,current.date);
 const operations=Object.fromEntries(kinds.map(k=>[k,c.operations[k]+Math.max(0,o.operations[k]-b.operations[k])]));
 const count=c.count+Math.max(0,o.count-b.count),known=Object.values(operations).reduce((a,b)=>a+b,0);
 return {...c,count,operations,legacy:Math.max(0,count-known)};
}
