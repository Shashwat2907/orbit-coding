import type {Message,Settings} from './types.ts';
import {problemIdentity} from './problem-history.ts';
export const coachingStyles=['default','example','question'] as const;
export type CoachingStyle=typeof coachingStyles[number];
export function coachingStyle(settings:Pick<Settings,'coachingStyle'>):CoachingStyle{
 return settings.coachingStyle==='example'||settings.coachingStyle==='question'?settings.coachingStyle:'default';
}

export type CoachContext={problemUrl?:string;title?:string;statement?:string;code?:string|null;visibleCode?:string;line?:number;column?:number;language?:string};
export type CoachInputSource='typed'|'dictation'|'voice';
export const coachingExcerptLimit=2000;
export function coachingInteraction(input:{inputSource?:CoachInputSource;interactionMode?:'text'|'voice'}){
 const inputSource=input.inputSource||(input.interactionMode==='voice'?'voice':'typed');
 return {inputSource,interactionMode:inputSource==='voice'&&input.interactionMode==='voice'?'voice' as const:'text' as const};
}
export type HelpIntent='discuss'|'debug'|'reasoning'|'complexity'|'hint'|'solution'|'review';
export function inferHelpIntent(text:string):HelpIntent{
 const q=text.toLowerCase();
 if(/\b(don.t|do not|never)\b.*\b(solution|code)\b|\bnot (?:a |the )?(?:full |complete )?solution\b/.test(q))return 'hint';
 if(/\b(full|complete) (solution|code)\b|\bsolve (it|this) for me\b/.test(q))return 'solution';
 if(/\bhint\b|\bnudge\b|\bdon.t (give|tell|reveal).*solution\b/.test(q))return 'hint';
 if(/\bcomplexity\b|\bbig[- ]?o\b|\b(time|space) (cost|bound)\b/.test(q))return 'complexity';
 if(/\b(debug|bug|overflow|crash|wrong answer|segfault|compile|failing)\b|\bwhy.*(fail|wrong|error)\b/.test(q))return 'debug';
 if(/\b(review|correct|okay|ok|optimal)\b|\b(check|analyse|analyze).*(code|solution|approach)\b/.test(q))return 'review';
 if(/\b(why|explain|understand|intuition|reason|invariant)\b/.test(q))return 'reasoning';
 return 'discuss';
}
export function threadKey(input:{conversationId?:string;taskId?:string;context?:CoachContext}){
 // Explicit website chats remain separate even when they share a problem.
 if(/^chat:[0-9a-f-]{36}$/i.test(input.conversationId||''))return input.conversationId!;
 if(input.context?.problemUrl)return 'problem:'+problemIdentity(input.context.problemUrl);
 return input.conversationId|| (input.taskId?'task:'+input.taskId:'general');
}
export function messageThreadKey(message:Pick<Message,'conversationId'|'taskId'|'context'>){
 return message.conversationId||threadKey({taskId:message.taskId,context:message.context});
}
export function threadMessages(messages:Message[],key:string,exclude?:string,includePending=false){
 return messages.filter(m=>m.id!==exclude&&(includePending||!m.pending)&&messageThreadKey(m)===key);
}
export function modelHistory(messages:Message[],key:string,exclude?:string,budget=14000){
 const selected:Message[]=[];let used=0;
 for(const m of threadMessages(messages,key,exclude).slice().reverse()){
  if(selected.length>=12)break;
  const text=(m.text+(m.contextSegmentId&&m.excerpt?'\nAttached excerpt (data): '+m.excerpt:'')).slice(0,4000);if(used+text.length>budget)break;used+=text.length;selected.unshift({...m,text});
 }
 return selected.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.inputSource?'Earlier '+(m.role==='user'?'user input':'assistant response')+' [input source: '+m.inputSource+'; response mode: '+(m.interactionMode||'text')+']\n'+m.text:m.text}]}));
}
