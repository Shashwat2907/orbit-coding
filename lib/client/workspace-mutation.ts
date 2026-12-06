import {CoachingContextChanged} from './coaching-stream.ts';
import type {ConversationReset} from '../domain/conversation-context';

// Only actions with server-checked field/version preconditions can be replayed
// after a rejected workspace commit. Never retry ambiguous network failures,
// an actual field conflict, payments/provider work, or unguarded state changes.
export function guardedWorkspaceEdit(path:string,payload:Record<string,unknown>,method:string){
 if(path==='workspace'&&method==='PATCH'&&Object.keys(payload).length===1&&payload.preferenceEdit&&typeof payload.preferenceEdit==='object')return 'kind'in payload.preferenceEdit&&['defaults','day','windows','reminders','absence','motion','coaching-style'].includes(String(payload.preferenceEdit.kind));
 if(path==='tracker'&&method==='PATCH')return (
  typeof payload.notes==='string'&&typeof payload.expectedNotes==='string'
  ||Array.isArray(payload.personalTopics)&&Array.isArray(payload.expectedTopics)
  ||typeof payload.personalDifficulty==='string'&&typeof payload.expectedDifficulty==='string'
  ||typeof payload.editorial==='object'&&payload.editorial!==null&&'expectedVersion' in payload.editorial
 )&&!['assistance','pattern','revisionNeeded','grades','actual'].some(key=>key in payload);
 if(path==='tasks'&&method==='PATCH')return typeof payload.expectedRecord==='object'&&payload.expectedRecord!==null;
 if(path==='contest-review'&&method==='PATCH')return typeof payload.expectedVersion==='number';
 if(path==='practice-import'&&method==='POST')return typeof payload.expectedRevision==='number'||typeof payload.expectedVersion==='number';
 if(path==='practice-review'&&method==='POST')return typeof payload.expectedVersion==='number'&&typeof payload.operationId==='string';
 if(path==='revision-lists')return typeof payload.expectedVersion==='number';
 if(path==='development')return typeof payload.expectedLink==='object'&&payload.expectedLink!==null;
 return false;
}

export async function workspaceMutation<T extends {revision:number}>(options:{
 path:string;payload:Record<string,unknown>;method:string;
 current:()=>T;refresh:()=>Promise<void>;
 request:(revision:number)=>Promise<{ok:boolean;status:number;data:Record<string,unknown>}>;
}):Promise<Record<string,unknown>>{
 for(let attempt=0;attempt<3;attempt++){
  const revision=options.current().revision,result=await options.request(revision);
  if(result.ok)return result.data;
  if(options.path==='coach'&&result.status===409&&result.data.code==='conversation_context_changed')
   throw new CoachingContextChanged(String(result.data.error),result.data.contextReset as ConversationReset|null,typeof result.data.revision==='number'?result.data.revision:undefined);
  if(result.status===409&&result.data.code==='workspace_conflict'){
   await options.refresh();
   if(attempt<2&&options.current().revision!==revision&&guardedWorkspaceEdit(options.path,options.payload,options.method))continue;
  }
  throw new Error(typeof result.data.error==='string'?result.data.error:'Unable to save.');
 }
 throw new Error('Your draft is preserved. Progress is changing; please try saving again.');
}
