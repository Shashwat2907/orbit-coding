// Only coding-editor content and caret metadata are exposed, never login state.
window.addEventListener('message',e=>{
 if(e.source!==window||e.origin!==location.origin||e.data?.channel!=='orbit-editor-request')return;
 const editors=window.monaco?.editor?.getEditors?.()||[],editor=editors.find(e=>e.hasTextFocus?.())||editors[0];
 const models=window.monaco?.editor?.getModels?.()||[],model=editor?.getModel?.()||models.find(m=>m.getLanguageId?.()==='cpp')||models[0];
 if(e.data.purpose==='locate-line'){
  const line=Number(e.data.line);if(!Number.isSafeInteger(line)||line<1||line>100000)return;
  if(editor&&line<=model.getLineCount()){editor.revealLineInCenter(line);editor.setPosition({lineNumber:line,column:1});editor.focus();return;}
  const number=Array.from(document.querySelectorAll('.monaco-editor .line-numbers')).find(n=>n.textContent===String(line));
  if(number){number.scrollIntoView({block:'center'});number.animate([{color:'#c2dcae',background:'#51754866'},{color:'#c2dcae',background:'#51754822'}],{duration:900});}return;
 }
 const node=document.querySelector('.monaco-editor'),position=editor?.getPosition?.(),status=node?.parentElement?.parentElement?.textContent?.match(/Ln\s+(\d+),\s*Col\s+(\d+)/);
 const value=model?.getValue?.();const visibleLines=node?Array.from(node.querySelectorAll('.view-line')).map(n=>{const number=Array.from(node.querySelectorAll('.line-numbers')).find(l=>l.style.top===n.style.top)?.textContent;return (number?'L'+number+': ':'')+(n.textContent?.replaceAll('\u00a0',' ')||'');}).join('\n'):'';
 window.postMessage({channel:'orbit-editor-response',requestId:e.data.requestId,purpose:e.data.purpose,code:value==null||String(value).length>100000?null:String(value),visibleCode:visibleLines.slice(0,10000),line:position?.lineNumber||Number(status?.[1])||null,column:position?.column||Number(status?.[2])||null,language:model?.getLanguageId?.()||'Unknown',focused:Boolean(document.activeElement?.closest?.('.monaco-editor'))},location.origin);
});
