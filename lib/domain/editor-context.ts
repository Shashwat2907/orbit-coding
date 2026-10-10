// Bounded coaching context keeps the caret's neighbourhood rather than losing
// it when the complete source exceeds the model budget.
export function editorContext(input:{code?:unknown;visibleCode?:unknown;line?:unknown},budget=3000){
 const source=String(input.code||input.visibleCode||''),full=Boolean(input.code),rows=source.split('\n'),line=Number(input.line);
 if(!source)return 'Editor source unavailable.';
 if(!full)return 'Visible editor excerpt (not complete; original line numbers may be unavailable):\n'+source.slice(0,budget);
 if(source.length<=budget)return 'Editor source (numbered):\n'+rows.map((row,i)=>`${i+1}: ${row}`).join('\n').slice(0,budget);
 const centre=Number.isInteger(line)&&line>0&&line<=rows.length?line-1:0,start=Math.max(0,centre-8),end=Math.min(rows.length,centre+9);
 let excerpt=rows.slice(start,end).map((row,i)=>`${start+i+1}: ${row}`).join('\n');
 if(excerpt.length>budget){const current=`${centre+1}: ${rows[centre]}`;excerpt=current.slice(0,budget);}
 return 'Numbered source excerpt; remaining source omitted. Only cite supplied line numbers:\n'+excerpt;
}
