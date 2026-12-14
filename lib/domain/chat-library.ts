import {conversationReset,type ConversationReset} from './conversation-context.ts';
import type {Attempt,Message} from './types.ts';
import {contestChatTitle,messageThreadKey,threadMessages} from './coaching-thread.ts';
export const conversationKey=messageThreadKey;
export function orderedMessages(messages:Message[]){return messages.slice().sort((a,b)=>a.timestamp.localeCompare(b.timestamp));}
export function chatLibrary(messages:Message[],query='',titles:Record<string,string>={},resets?:Record<string,ConversationReset>){
 const savedTitle=(key:string)=>Object.hasOwn(titles,key)&&typeof titles[key]==='string'?titles[key]:'';
 const excerpt=(text:string)=>text.replace(/```[\s\S]*?(?:```|$)/g,' ').replace(/\[line:(\d+)\]/g,'line $1').replace(/[#*_`]/g,'').replace(/\s+/g,' ').slice(0,150);
 const groups=new Map<string,Message[]>();
 const ordered=orderedMessages(messages);
 for(const message of ordered){const key=conversationKey(message);const group=groups.get(key)||[];group.push(message);groups.set(key,group);}
 const needle=query.trim().toLowerCase();
 return [...groups].filter(([key,items])=>!needle||key.toLowerCase().includes(needle)||savedTitle(key).toLowerCase().includes(needle)||items.some(m=>(m.text+' '+(m.context?.title||'')).toLowerCase().includes(needle))).map(([id,items])=>{
  const first=items.find(m=>m.role==='user')||items[0],latest=items.at(-1)!;
  const testMarker=/^(Validation only, not a learning solve:|Synthetic voice QA only, not a practice solve\.|QA fixture|QA only[ —:-])/;
  const startsAsTest=testMarker.test(first.text)||testMarker.test(first.context?.title||'');
  const realContextFollowup=items.some(m=>m!==first&&m.role==='user'&&m.context?.problemUrl&&!testMarker.test(m.text)&&!testMarker.test(m.context.title||''));
  const reset=conversationReset({chatContextResets:resets},id);
  return {id,title:savedTitle(id)||contestChatTitle(id)||first.context?.title||first.text.replace(/\s+/g,' ').slice(0,90),preview:excerpt(latest.text),updatedAt:latest.timestamp,count:items.length,pending:items.some(m=>m.pending&&(!reset||m.contextSegmentId===reset.id)),problemUrl:items.find(m=>m.context?.problemUrl)?.context?.problemUrl,isTest:startsAsTest&&!realContextFollowup};
 }).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)||a.id.localeCompare(b.id));
}
export function conversationPage(messages:Message[],key:string,before?:string,limit=40){
 const all=orderedMessages(threadMessages(messages,key,undefined,true));
 const end=before?all.findIndex(m=>m.id===before):all.length;
 if(end<0)throw new Error('This conversation page changed. Reload the conversation.');
 const start=Math.max(0,end-Math.max(1,Math.min(60,limit))),page=all.slice(start,end);
 return {messages:page,before:start? page[0].id:null,total:all.length};
}

export type ChatAttemptEvidence=Pick<Attempt,'title'|'verdict'|'timestamp'>;
export function chatAttemptEvidenceIds(message:Message){
 return message.role==='assistant'?[...new Set(message.evidenceIds||[])].slice(0,12):[];
}
export function chatAttemptEvidence(messages:Message[],attempts:Attempt[]):Record<string,ChatAttemptEvidence|null>{
 const ids=new Set(messages.flatMap(chatAttemptEvidenceIds));
 if(!ids.size)return {};
 const records=new Map<string,ChatAttemptEvidence|null>([...ids].map(id=>[id,null]));
 for(const {id,title,verdict,timestamp} of attempts){
  if(ids.has(id))records.set(id,{title,verdict,timestamp});
 }
 return Object.fromEntries(records);
}
