import {archivedEvidence,dsaCoachingMessages} from './dsa-workspace.ts';
import {problemTopics} from './problem-metadata.ts';
import type {Workspace} from './types';
export function indexWorkspace(s:Workspace){s.searchIndex=[{id:'preferences',kind:'settings',title:'Availability and preferences',text:'study windows college homework reminders notifications theme motion absences export restore'},...(s.revisionLists||[]).filter(l=>!l.archivedAt).map(l=>({id:l.id,kind:'revision-list',title:l.name,text:[l.description,...l.items.map(i=>i.title+' '+i.note)].join(' ')})),...s.sessions.map(session=>({id:session.id,kind:'session',title:(s.tasks.find(t=>t.id===session.taskId)?.title||'Study session')+' · '+session.startedAt.slice(0,10),text:[session.reflection,session.assistance,session.taskId].join(' ')})),...s.attempts.map(a=>({id:a.id,kind:'attempt-view',title:a.title,text:[a.provider,a.providerId,a.verdict,a.problemUrl,a.language].join(' ')})),...s.tasks.map(t=>({id:t.id,kind:'task',title:t.title,text:[t.id,t.topic,t.instructions,t.notes,t.criteria,t.resource,t.resourceTitle,t.learningUnit?.goal,t.learningUnit?.example,...(t.learningUnit?.lessons||[]).map(l=>l.title+' '+l.summary+' '+l.chapter+' '+l.url),...(t.learningUnit?.recall||[]).map(q=>q.prompt+' '+(t.learningUnit?.answers[q.id]||''))].join(' ')})),...s.problems.map(p=>({id:p.id,kind:'problem',title:p.title,text:[p.id,...problemTopics(p),p.pattern,p.notes,p.url,p.personalDifficulty||p.difficulty,p.revision==='Yes'?'revision':'',...(p.companies||[]).map(c=>c.name)].join(' ')})),...s.checks.map(c=>({id:c.id,kind:'check',title:c.title,text:c.instructions+' '+c.criteria})),...s.messages.map(m=>({id:m.id,kind:'conversation',title:m.text.slice(0,80),text:m.text})),...s.insights.map(i=>({id:i.id,kind:'review',title:i.title,text:i.body+' '+i.action})),...s.connections.map(c=>({id:c.id,kind:'profile',title:c.label,text:c.message+' '+c.id}))];s.searchIndex=workspaceSearchEntries(s);}
export function search(s:Workspace,query:string){const q=query.trim().toLowerCase();if(!q)return [];const words=q.split(/\s+/);return workspaceSearchEntries(s).map(entry=>{const title=entry.title.toLowerCase(),body=entry.text.toLowerCase();let score=entry.id.toLowerCase()===q?100:0;if(title===q)score+=80;else if(title.includes(q))score+=40;if(words.every(w=>(title+' '+body).includes(w)))score+=20;if(!score&&q.length>3){const letters=q.replace(/\s/g,'');let n=0;for(const c of title){if(c===letters[n])n++;if(n===letters.length){score=5;break;}}}return {...entry,score};}).filter(e=>e.score>0).sort((a,b)=>b.score-a.score).slice(0,40);}


export function workspaceSearchEntries(s:Workspace){
 const {tasks,sessions,records}=archivedEvidence(s);
 const messages=new Set(dsaCoachingMessages(s).map(message=>message.id));
 const insights=new Map(s.insights.map(insight=>[insight.id,insight]));
 const visible=s.searchIndex.filter(entry=>{
  switch(entry.kind){
   case 'development':return false;
   case 'task':return !tasks.has(entry.id);
   case 'session':return !sessions.has(entry.id);
   case 'profile':return entry.id!=='github';
   case 'conversation':return messages.has(entry.id);
   case 'review':{
    const insight=insights.get(entry.id);
    return entry.id!=='github-evidence'&&Boolean(insight&&!insight.evidenceIds.some(id=>records.has(id)));
   }
   default:return true;
  }
 });
 return visible.map(entry=>{
  if(entry.kind!=='review')return entry;
  const insight=insights.get(entry.id)!;
  return {...entry,title:insight.title,text:insight.body+' '+insight.action};
 });
}

// Resolve a saved reference without ranking or publishing archive entries in search.
export function exactWorkspaceEvidence(s:Workspace,id:string){
 if(s.development?.some(change=>change.id===id))return {kind:'development',id};
 const session=s.sessions.find(session=>session.id===id);
 if(session)return {kind:s.tasks.some(task=>task.id===session.taskId&&task.track==='web')?'archived-session':'session',id};
 if(s.tasks.some(task=>task.id===id))return {kind:'task',id};
 if(s.attempts.some(attempt=>attempt.id===id))return {kind:'attempt-view',id};
 if(s.problems.some(problem=>problem.id===id))return {kind:'problem',id};
 if(s.messages.some(message=>message.id===id))return {kind:'conversation',id};
 const entry=workspaceSearchEntries(s).find(entry=>entry.id===id);
 return entry&&{kind:entry.kind,id};
}
