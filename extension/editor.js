// Requests expose only the active coding editor, never cookies or arbitrary page fields.
window.addEventListener('message',e=>{
 if(e.source!==window||e.origin!==location.origin||e.data?.channel!=='orbit-editor-request')return;
 const models=window.monaco?.editor?.getModels?.()||[],model=models.find(m=>m.getLanguageId?.()==='cpp')||models[0];
 const value=model?.getValue?.();const focus=Boolean(document.activeElement?.closest?.('.monaco-editor'));
 window.postMessage({channel:'orbit-editor-response',requestId:e.data.requestId,purpose:e.data.purpose,code:value==null||String(value).length>100000?null:String(value),language:model?.getLanguageId?.()||'Unknown',focused:focus},location.origin);
});
