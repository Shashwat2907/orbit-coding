import {z} from 'zod';
import {messageThreadKey,threadKey} from './coaching-thread.ts';
import type {Job,Message,Workspace} from './types';

export const contextSegmentSchema=z.string().guid();
export const conversationKeySchema=z.string().min(1).max(180);
export const conversationResetSchema=z.object({id:contextSegmentSchema,at:z.string().datetime(),requestId:contextSegmentSchema.optional()});
export type ConversationReset=z.infer<typeof conversationResetSchema>;
export const resetConversationSchema=z.object({
 conversationId:conversationKeySchema,
 anchorMessageId:z.string().min(1).max(180),
 expectedSegmentId:contextSegmentSchema.nullable(),
 requestId:contextSegmentSchema,
});
export type ResetConversation=z.infer<typeof resetConversationSchema>;
export type ResetContextResult=
 | {status:'saved'|'changed'|'active';revision:number;contextReset:ConversationReset|null}
 | {status:'missing'}
 | {status:'busy'};

export const contextChangedMessage='Conversation context changed. Your draft is still here. Review the context and send again.';
export const replyActiveMessage='Orby is answering in this conversation. Wait for the reply to finish, then try again.';
export const olderQuestionMessage='Orby started fresh after this question. Send a new message to continue.';

export function conversationReset(s:Pick<Workspace,'chatContextResets'>,key:string){
 const resets=s.chatContextResets;
 return resets&&Object.hasOwn(resets,key)?resets[key]:undefined;
}

export function activeContextMessages(messages:Message[],reset:ConversationReset|undefined){
 return reset?messages.filter(m=>m.contextSegmentId===reset.id):messages;
}

export function coachingJobThread(s:Pick<Workspace,'messages'>,job:Job){
 if(typeof job.payload.conversationId==='string')return job.payload.conversationId;
 const message=s.messages.find(m=>m.id===job.payload.userMessageId);
 return message?messageThreadKey(message):threadKey(job.payload);
}

export function coachingJobInContext(s:Workspace,job:Job){
 return job.payload.contextSegmentId===conversationReset(s,coachingJobThread(s,job))?.id;
}

type ResetProjection={
 revision:number;
 contextReset:ConversationReset|null;
 conversationId?:string|null;
 taskId?:string|null;
 problemUrl?:string|null;
 anchorId?:string|null;
 reservedConversationId?:string|null;
 expiresAt?:string|null;
};
export function checkConversationReset(row:ResetProjection|undefined,input:ResetConversation):ResetContextResult|undefined{
 if(!row?.anchorId||messageThreadKey({conversationId:row.conversationId??undefined,taskId:row.taskId??undefined,context:row.problemUrl?{problemUrl:row.problemUrl}:undefined})!==input.conversationId)return {status:'missing'};
 const {revision,contextReset}=row;
 if(contextReset?.requestId===input.requestId)return {status:'saved',revision,contextReset};
 if((contextReset?.id??null)!==input.expectedSegmentId)return {status:'changed',revision,contextReset};
 if(row.reservedConversationId===input.conversationId&&Date.parse(row.expiresAt||'')>Date.now())return {status:'active',revision,contextReset};
}
