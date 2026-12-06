import {marked} from 'marked';
import katex from 'katex';
const escape=text=>String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Model HTML is text. Only this renderer and bounded untrusted KaTeX produce markup.
export function responseHTML(input,{journalLinks=false}={}){
 const text=String(input).slice(0,60000),math=[];let marker='\uE000ORBIT';while(text.includes(marker))marker+='M';
 const prepared=text.replace(/(```[\s\S]*?(?:```|$)|~~~[\s\S]*?(?:~~~|$)|`[^`\n]*`)|\$\$([\s\S]*?)\$\$|\\\[([\s\S]*?)\\\]|\\\(([^\n]*?)\\\)|\$([^$\n]+)\$/g,(raw,code,display,bracket,paren,inline)=>{
  if(code)return code;const source=display??bracket??paren??inline;if(source.length>2048)return raw;
  let html;try{html=katex.renderToString(source,{displayMode:display!==undefined||bracket!==undefined,output:'htmlAndMathml',throwOnError:true,trust:false,maxExpand:200,maxSize:10,strict:'ignore',macros:{}});}catch{html='<code class="math-unavailable" title="This expression could not be rendered">'+escape(raw)+'</code>';}
  math.push(html);return marker+(math.length-1)+'\uE001';
 });
 function plain(value){return String(value).split(new RegExp('('+marker+'\\d+\uE001)','g')).map(part=>part.startsWith(marker)&&part.endsWith('\uE001')?math[Number(part.slice(marker.length,-1))]??escape(part):escape(part).replace(/\[line:(\d{1,6})\]/g,'<span class="response-line" data-line="$1">line $1</span>')).join('');}
 function url(value){try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)?escape(u.href):null;}catch{return null;}}
 function render(tokens){return tokens.map(t=>{const inside=()=>render(t.tokens||[]);switch(t.type){
  case 'space':return '';
  case 'text':return t.tokens?inside():plain(t.text);
  case 'paragraph':return '<p>'+inside()+'</p>';
  case 'heading':{const n=Math.min(4,Math.max(2,t.depth));return '<h'+n+'>'+inside()+'</h'+n+'>';}
  case 'strong':return '<strong>'+inside()+'</strong>';
  case 'em':return '<em>'+inside()+'</em>';
  case 'del':return '<del>'+inside()+'</del>';
  case 'codespan':return '<code'+(t.text.length<=40?' class="response-code-short"':'')+'>'+escape(t.text)+'</code>';
  case 'code':return '<pre><code>'+escape(t.text)+'</code></pre>';
  case 'br':return '<br>';
  case 'hr':return '<hr>';
  case 'blockquote':return '<blockquote>'+inside()+'</blockquote>';
  case 'list':{const tag=t.ordered?'ol':'ul';return '<'+tag+(t.ordered?' start="'+Number(t.start||1)+'"':'')+'>'+t.items.map(item=>'<li>'+(item.task?(item.checked?'✓ ':'○ '):'')+render(item.tokens)+'</li>').join('')+'</'+tag+'>';}
  case 'link':{
   if(journalLinks&&/^\/\?view=tracker&kind=problem&record=(?:[\w.-]|%[a-f0-9]{2})+$/i.test(t.href)){
    return '<a href="'+escape(t.href)+'" target="_blank" rel="noopener noreferrer">'+inside()+'</a>';
   }
   const href=url(t.href);
   return href?'<a href="'+href+'" target="_blank" rel="noopener noreferrer">'+inside()+'</a>':inside();
  }
  case 'image':return plain(t.text||'');
  case 'table':return '<div class="response-table"><table><thead><tr>'+t.header.map(c=>'<th>'+render(c.tokens)+'</th>').join('')+'</tr></thead><tbody>'+t.rows.map(row=>'<tr>'+row.map(c=>'<td>'+render(c.tokens)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  default:return plain(t.text??t.raw??'');
 }}).join('');}
 return render(marked.lexer(prepared,{gfm:true}));
}
// New replies reveal word groups without reparsing math. Accessibility sees the
// complete answer immediately. Restored history and reduced motion stay still.
export function revealResponse(node,{reduced=false}={}){
 if(reduced||!node?.animate)return ()=>{};
 const doc=node.ownerDocument,walker=doc.createTreeWalker(node,4),texts=[];let next;
 while((next=walker.nextNode()))if(!next.parentElement.closest('pre,code,.katex,a')&&next.textContent.trim())texts.push(next);
 const spans=[];let groups=0;
 for(const text of texts){const parts=text.textContent.match(/\S+\s*/g)||[];if(groups+Math.ceil(parts.length/4)>180)break;const fragment=doc.createDocumentFragment();if(/^\s/.test(text.textContent))fragment.append(' ');
  for(let i=0;i<parts.length;i+=4){const span=doc.createElement('span');span.className='response-phrase';span.textContent=parts.slice(i,i+4).join('');fragment.append(span);spans.push(span);groups++;}text.replaceWith(fragment);
 }
 const animations=spans.map((span,i)=>span.animate([{opacity:0,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:180,delay:Math.min(i*24,1300),fill:'backwards',easing:'ease-out'}));
 return ()=>animations.forEach(a=>a.cancel());
}
export function spokenResponse(text){
 let speech=String(text)
  .replace(/(```|~~~)[\s\S]*?(?:\1|$)/g,'The code example is in your transcript.')
  .replace(/\[line:(\d+)\]/g,'line $1').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1')
  .replace(/https?:\/\/\S+/g,'the linked page')
  .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,'saved attempt')
  .replace(/^\s{0,3}#{1,6}\s+(.+)$/gm,'$1.').replace(/^\s*(?:[-*+] |\d+[.)] )/gm,'')
  .replace(/\\leq?\b|≤|<=/g,' less than or equal to ').replace(/\\geq?\b|≥|>=/g,' greater than or equal to ')
  .replace(/\\(?:lt)\b|</g,' less than ').replace(/\\(?:gt)\b|>/g,' greater than ')
  .replace(/\\times\b/g,' times ').replace(/\\neq\b|!=/g,' is not equal to ').replace(/==/g,' equals ')
  .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g,'$1 divided by $2').replace(/\\(?:text|mathrm|operatorname)\{([^{}]+)\}/g,'$1')
  .replace(/\bC\+\+/g,'C plus plus').replace(/\bO\(1\)/g,'constant time').replace(/\bO\(n\)/g,'linear time').replace(/\bO\(n\^2\)/g,'quadratic time').replace(/\bO\(n\s*log\s*n\)/g,'n log n time')
  .replace(/\^2\b/g,' squared').replace(/\\(?:\[|\]|\(|\))|\$/g,'').replace(/[*`#]/g,'')
  .replace(/[\t ]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();
 // Keep sentence/paragraph boundaries for prosody, and never end mid-word.
 if(speech.length>3800){let cut=speech.slice(0,3700);const end=Math.max(cut.lastIndexOf('. '),cut.lastIndexOf('.\n'),cut.lastIndexOf('? '));cut=end>3000?cut.slice(0,end+1):cut.slice(0,cut.lastIndexOf(' '))+'.';speech=cut+'\n\nThe rest is in your written reply.';}
 return speech;
}
