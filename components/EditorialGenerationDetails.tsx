import type {Attempt,EditorialGeneration} from '@/lib/domain/types';
import {generationOutcomeLabel} from '@/lib/domain/editorial-generation';
const date=(at:string)=>new Date(at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'})+' IST';
function Receipt({receipt}:{receipt:EditorialGeneration}){
 const usage=receipt.usage,items: [string,number|undefined][]=[['Input tokens',usage?.inputTokens],['Output tokens',usage?.outputTokens],['Thinking tokens',usage?.thinkingTokens],['Cached input tokens',usage?.cachedTokens],['Tool tokens',usage?.toolTokens],['Total tokens',usage?.totalTokens]];
 return <article className="editorial-receipt"><strong>{generationOutcomeLabel(receipt.outcome)}</strong><dl>
  <div><dt>Source</dt><dd>{receipt.source==='gemini'?'Google Gemini API':'Prewritten local reference'}</dd></div>
  <div><dt>Started</dt><dd>{date(receipt.startedAt)}</dd></div>
  {receipt.completedAt&&<div><dt>Finished</dt><dd>{date(receipt.completedAt)}</dd></div>}
  {receipt.model&&<div><dt>Requested model</dt><dd>{receipt.model}</dd></div>}
  {receipt.modelVersion&&<div><dt>Returned model</dt><dd>{receipt.modelVersion}</dd></div>}
  {receipt.httpStatus!==undefined&&<div><dt>HTTP result</dt><dd>{receipt.httpStatus}</dd></div>}
  {receipt.responseId&&<div><dt>Google response ID</dt><dd>{receipt.responseId}</dd></div>}
  {items.filter(([,n])=>n!==undefined).map(([label,n])=><div key={label}><dt>{label}</dt><dd>{n!.toLocaleString('en-IN')}</dd></div>)}
 </dl><p className="quiet-note">{receipt.source==='local_reference'?'No Gemini request was made for this reference.':usage?'Token counts were returned by Google for this request. They are not billing charges; cached input is part of input, and total may also include thinking or tool tokens.':'Google token usage was not recorded for this request. Missing counts are unknown, not zero.'}</p></article>;
}
export default function EditorialGenerationDetails({attempt}:{attempt?:Attempt}){
 const review=attempt?.review,current=review?.generation,history=[...(attempt?.editorialGenerations||[])].reverse();
 const receipts=current&&!history.some(r=>r.id===current.id)?[...history,current]:history;
 const local=current?.source==='local_reference'||!current&&!!review?.referenceSource;
 return <section className="editorial-provenance" aria-label="Editorial generation details">
  <p className="editorial-origin"><strong>Generated draft source</strong><span>{current?.source==='gemini'?'Google Gemini API · '+(current.modelVersion||current.model):local?'Prewritten local reference':review?'Not recorded for this older draft':'No published draft yet'}</span></p>
  {review&&<p className="quiet-note">Draft saved {date(review.generatedAt)}.{!current&&!local?' Its original model and token usage were not saved; current connection settings cannot establish them.':''}{local?' This draft did not require a Gemini request.':''}</p>}
  {!!receipts.length&&<details><summary>Request history · {receipts.length}{history[0]?' · '+generationOutcomeLabel(history[0].outcome):''}</summary><p className="quiet-note">Recent generation attempts, including rejected replacements. Your saved edition stays separate from generated drafts.</p>{receipts.map(r=><Receipt key={r.id} receipt={r}/>)}<p className="quiet-note">These receipts do not identify your Google project or API key. Compare them with the matching project in Google AI Studio → Dashboard → Usage. Orbit’s daily request allowance is a separate local limit.</p></details>}
 </section>;
}
