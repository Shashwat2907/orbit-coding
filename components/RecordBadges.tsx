export function StatusBadge({label}:{label:string}){
 const text=label.replaceAll('_',' '),lower=text.toLowerCase();
 const tone=/^(accepted|ok|done|independent|mastered|solved)/.test(lower)?'success':/wrong answer|failed|error/.test(lower)?'danger':/paused|in progress/.test(lower)?'accent':'neutral';
 return <span className={'record-status '+tone}><i aria-hidden="true"/>{text==='not started'?'Not started':text==='paused'?'Paused':text}</span>;
}
export function DifficultyBadge({label}:{label:string}){
 const tone=label==='Easy'?'success':label==='Medium'?'warning':label==='Hard'?'danger':'neutral';
 return <span className={'difficulty-chip '+tone}>{['Unknown','Unrated',''].includes(label)?'—':label}</span>;
}
