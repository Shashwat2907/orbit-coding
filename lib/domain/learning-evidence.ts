import type {Attempt,Message} from './types';
// Explicit test IDs from the earlier validation workflow are preserved, but
// never train a personal review or contribute to learning totals.
export const learningAttempt=(a:Pick<Attempt,'providerId'|'title'>)=>!/^local-test-/.test(a.providerId)&&a.title!=='Local validation fixture';
export function learningMessages(messages:Message[]){
 const testThread=new Map<string,boolean>();return messages.filter(m=>{const key=m.conversationId||'general';if(m.role==='user')testThread.set(key,/^(Validation only, not a learning solve:|Synthetic voice QA only, not a practice solve\.|QA fixture)/.test(m.text));return !testThread.get(key);});
}
