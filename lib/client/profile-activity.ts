import type {Workspace} from '../domain/types';
import {providerProfile} from '../domain/profile.ts';

// Workspace revisions also change for chats, notes and AI jobs. Those changes
// must not trigger another historical activity read.
export function profileActivityVersion(s:Workspace) {
  return JSON.stringify([
    s.totals?.attempts??s.attempts.length,
    s.attempts.filter(a=>a.provider==='leetcode'||a.provider==='codeforces')
      .map(a=>[a.id,a.provider,a.problemUrl,a.title,a.verdict,a.timestamp]).sort((a,b)=>a[0].localeCompare(b[0])),
    ['leetcode','codeforces'].map(id=>{
      const connection=s.connections.find(c=>c.id===id);
      return [id,connection?.lastSync,providerProfile(connection).browserObservedAt];
    }),
  ]);
}
