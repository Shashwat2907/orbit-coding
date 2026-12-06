import type {Workspace} from './types';

export function developmentTaskIds(s:Pick<Workspace,'tasks'>){
 return new Set(s.tasks.filter(task=>task.track==='web').map(task=>task.id));
}

export function archivedEvidence(s:Pick<Workspace,'tasks'|'development'|'sessions'>){
 const tasks=developmentTaskIds(s);
 const sessions=new Set((s.sessions||[]).filter(session=>tasks.has(session.taskId)).map(session=>session.id));
 const records=new Set([...tasks,...sessions,...(s.development||[]).map(change=>change.id)]);
 return {tasks,sessions,records};
}

export function dsaCoachingMessages(s:Pick<Workspace,'tasks'|'development'|'sessions'|'messages'>){
 const {tasks,records}=archivedEvidence(s);
 return s.messages.filter(message=>!tasks.has(message.taskId||'')&&
  !(message.conversationId?.startsWith('task:')&&tasks.has(message.conversationId.slice(5)))&&
  !message.evidenceIds?.some(id=>records.has(id)));
}
