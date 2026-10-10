import {Fragment} from 'react';
function inline(text:string){return text.split(/(`[^`\n]+`|\*\*[^*]+\*\*)/g).map((part,i)=>part.startsWith('`')?<code key={i}>{part.slice(1,-1)}</code>:part.startsWith('**')?<strong key={i}>{part.slice(2,-2)}</strong>:<Fragment key={i}>{part}</Fragment>);}
// A deliberately small, safe formatter: never render model-supplied HTML.
export default function LearningResponse({text}:{text:string}){return <div className="learning-response">{text.split(/(```[\s\S]*?```)/g).map((part,i)=>part.startsWith('```')?<pre key={i}><code>{part.replace(/^```[^\n]*\n?/,'').replace(/```$/,'')}</code></pre>:part.split(/\n{2,}/).filter(Boolean).map((p,j)=><p key={i+'-'+j}>{inline(p)}</p>))}</div>;}
