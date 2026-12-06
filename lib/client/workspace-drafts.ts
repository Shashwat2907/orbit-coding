// Private, in-memory state owned by one mounted workspace. Never persisted to
// browser storage, exported, sent to AI or shared across signed-in accounts.
export type DraftSource='typed'|'dictation'|'voice';
export type NoteDraft={kind:'note';text:string;saved:string;pending:boolean};
export type ChatDraft={kind:'chat';text:string;source:DraftSource};
type ExcerptDraft={kind:'excerpt';text:string};
export type SendDraft={kind:'send';requestId:string;signature:string;pending:boolean};
type Draft=NoteDraft|ChatDraft|ExcerptDraft|SendDraft;
type Snapshot=Readonly<{[key:string]:Draft}>;
export type WorkspaceDraftStore=ReturnType<typeof createWorkspaceDraftStore>;
export function coachingSendSignature(input:{text:string;inputSource:DraftSource;interactionMode:string;conversationId:string;fullSolution:boolean;excerpt?:string}){
 return JSON.stringify([input.text,input.inputSource,input.interactionMode,input.conversationId,input.fullSolution,input.excerpt]);
}
export function createWorkspaceDraftStore(){
 let snapshot:Snapshot={};const listeners=new Set<()=>void>();
 function put(key:string,value:Draft|undefined){const old=snapshot[key];if(!old&&!value)return;if(old&&value&&Object.keys(old).length===Object.keys(value).length&&Object.entries(value).every(([k,v])=>Reflect.get(old,k)===v))return;const next={...snapshot};if(value)next[key]=value;else delete next[key];snapshot=next;listeners.forEach(fn=>fn());}
 return {getSnapshot:()=>snapshot,getServerSnapshot:():Snapshot=>emptySnapshot,subscribe:(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};},
  note:(id:string)=>snapshot['note:'+id] as NoteDraft|undefined,
  saveNote:(id:string,text:string,saved:string,pending=false)=>put('note:'+id,text===saved&&!pending?undefined:{kind:'note',text,saved,pending}),
  discardNote:(id:string)=>put('note:'+id,undefined),
  chat:(id:string)=>snapshot['chat:'+id] as ChatDraft|undefined,
  excerpt:(id:string)=>(snapshot['excerpt:'+id] as ExcerptDraft|undefined)?.text||'',
  setExcerpt:(id:string,text:string)=>put('excerpt:'+id,text?{kind:'excerpt',text}:undefined),
  setChat:(id:string,text:string,source:DraftSource='typed')=>{const old=snapshot['chat:'+id] as ChatDraft|undefined,retry=snapshot['send:'+id] as SendDraft|undefined;if(retry&&!retry.pending&&(old?.text!==text||old?.source!==source))put('send:'+id,undefined);put('chat:'+id,text?{kind:'chat',text,source}:undefined);},
  carryChat:(id:string,text:string,source:DraftSource)=>{if(text&&!snapshot['chat:'+id])put('chat:'+id,{kind:'chat',text,source});},
  sentChat:(id:string,text:string,source:DraftSource)=>{const current=snapshot['chat:'+id] as ChatDraft|undefined;if(current?.text===text&&current.source===source)put('chat:'+id,undefined);},
  sentExcerpt:(id:string,text:string)=>{const current=snapshot['excerpt:'+id];if(current?.kind==='excerpt'&&current.text===text)put('excerpt:'+id,undefined);},
  pending:()=>Object.values(snapshot).some(d=>d.kind==='send'&&d.pending),
  beginSend:(id:string,signature:string)=>{if(Object.values(snapshot).some(d=>d.kind==='send'&&d.pending))return null;const previous=snapshot['send:'+id] as SendDraft|undefined,requestId=previous?.signature===signature?previous.requestId:crypto.randomUUID();put('send:'+id,{kind:'send',signature,requestId,pending:true});return requestId;},
  finishSend:(id:string,requestId:string,acknowledged:boolean)=>{const current=snapshot['send:'+id] as SendDraft|undefined;if(current?.requestId===requestId)put('send:'+id,acknowledged?undefined:{...current,pending:false});},
 };
}
const emptySnapshot:Snapshot={};
export function hasWorkspaceDrafts(snapshot:Snapshot){return Object.values(snapshot).some(d=>d.kind==='note'||(d.kind==='chat'||d.kind==='excerpt')&&!!d.text.trim()||d.kind==='send'&&d.pending);}
