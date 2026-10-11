// Only coding-editor content and caret metadata are exposed, never login state.
window.addEventListener('message',e=>{
 if(e.source!==window||e.origin!==location.origin||e.data?.channel!=='orbit-editor-request')return;
 const editors=window.monaco?.editor?.getEditors?.()||[],editor=editors.find(e=>e.hasTextFocus?.())||editors[0];
 const models=window.monaco?.editor?.getModels?.()||[],model=editor?.getModel?.()||models.find(m=>m.getLanguageId?.()==='cpp')||models[0];
 if(e.data.purpose==='locate-line'){
  const line=Number(e.data.line);if(!Number.isSafeInteger(line)||line<1||line>100000)return;
  const reveal=e.data.reveal!==false;
  if(typeof e.data.expectedCode==='string'&&model?.getValue?.()!==e.data.expectedCode){window.postMessage({channel:'orbit-editor-line',requestId:e.data.requestId,line,bounds:null},location.origin);return;}
  if(reveal&&editor&&model&&line<=model.getLineCount())editor.revealLineInCenter(line,1);
  const measure=()=>{
   const node=editor?.getDomNode?.()||document.querySelector('.monaco-editor');
   const number=node&&Array.from(node.querySelectorAll('.line-numbers')).find(n=>n.textContent.trim()===String(line));
   let bounds=null;
   if(number){const r=number.getBoundingClientRect(),view=node.getBoundingClientRect();if(r.height>0&&r.top>=Math.max(0,view.top)&&r.bottom<=Math.min(innerHeight,view.bottom)&&r.left>=0&&r.left<innerWidth){bounds={left:r.left,top:r.top,height:r.height,editorRight:view.right};if(reveal&&!matchMedia('(prefers-reduced-motion: reduce)').matches)number.animate([{background:'#d7dec180',color:'#eff5e9'},{background:'#d7dec120',color:'#eff5e9'}],{duration:1000});}}
   window.postMessage({channel:'orbit-editor-line',requestId:e.data.requestId,line,bounds},location.origin);
  };
  if(reveal&&!editor){const number=Array.from(document.querySelectorAll('.monaco-editor .line-numbers')).find(n=>n.textContent.trim()===String(line));number?.scrollIntoView({block:'center'});}
  requestAnimationFrame(()=>requestAnimationFrame(measure));return;
 }
 const node=document.querySelector('.monaco-editor'),position=editor?.getPosition?.(),status=node?.parentElement?.parentElement?.textContent?.match(/Ln\s+(\d+),\s*Col\s+(\d+)/);
 const value=model?.getValue?.();const visibleLines=node?Array.from(node.querySelectorAll('.view-line')).map(n=>{const number=Array.from(node.querySelectorAll('.line-numbers')).find(l=>l.style.top===n.style.top)?.textContent;return (number?'L'+number+': ':'')+(n.textContent?.replaceAll('\u00a0',' ')||'');}).join('\n'):'';
 window.postMessage({channel:'orbit-editor-response',requestId:e.data.requestId,purpose:e.data.purpose,code:value==null||String(value).length>100000?null:String(value),visibleCode:visibleLines.slice(0,10000),line:position?.lineNumber||Number(status?.[1])||null,column:position?.column||Number(status?.[2])||null,language:model?.getLanguageId?.()||'Unknown',focused:Boolean(document.activeElement?.closest?.('.monaco-editor'))},location.origin);
});
