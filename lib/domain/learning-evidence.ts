import type {Attempt,Message,Session} from './types';
// Explicit test IDs from the earlier validation workflow are preserved, but
// never train a personal review or contribute to learning totals.
export const learningAttempt=(a:Pick<Attempt,'providerId'|'title'>)=>!/^local-test-/.test(a.providerId)&&a.title!=='Local validation fixture';

export function recentWorkspaceAttempts(attempts:Attempt[]){
 return attempts.toSorted((a,b)=>b.timestamp.localeCompare(a.timestamp)).slice(0,200);
}

export function recentWorkspaceSessions(sessions:Session[]){
 const recent=sessions.slice(-180),ids=new Set(recent.map(session=>session.id));
 return [...sessions.filter(session=>!session.endedAt&&!ids.has(session.id)),...recent];
}

export function learningMessages(messages:Message[]){
 const testThread=new Map<string,boolean>();return messages.filter(m=>{const key=m.conversationId||'general';if(m.role==='user')testThread.set(key,/^(Validation only, not a learning solve:|Synthetic voice QA only, not a practice solve\.|QA fixture)/.test(m.text));return !testThread.get(key);});
}
