import {registerObservedProblem} from '../domain/problem-history';
import {learningAttempt} from '../domain/learning-evidence';
import {queueEditorialRepair} from '../domain/editorial-quality';
import {environment,load,save,Conflict} from './store';
import {expireReplay,settleAttemptTiming} from './editor-evidence';
import {reconcile} from '../domain/reconcile';
import {refreshProvider} from './providers';
import {refreshCalendar} from './calendar';
import {runJobs} from './sheets';
import {runAnalysis} from './analysis-jobs';
import {sendNotifications} from './notifications';
import {today,weekday,complete,remaining,createProposal,planningFingerprint} from '../domain/planning';
import type {Workspace} from '../domain/types';
export async function acquireSyncLease(owner:string){const db=environment().DB!,token=crypto.randomUUID(),now=new Date().toISOString(),expires=new Date(Date.now()+10*60000).toISOString();const result=await db.prepare('INSERT INTO sync_leases(owner,token,expires_at) VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET token=excluded.token,expires_at=excluded.expires_at WHERE sync_leases.expires_at<=? RETURNING token').bind(owner,token,expires,now).all();return result.results.length?token:null;}
export async function releaseSyncLease(owner:string,token:string){await environment().DB!.prepare('DELETE FROM sync_leases WHERE owner=? AND token=?').bind(owner,token).run();}
export async function persistObservation(owner:string,base:Workspace,observed:Workspace,action:string){for(let retry=0;retry<3;retry++){const current=await load(owner),next=reconcile(base,observed,current);try{return await save(owner,next,current.revision,action);}catch(e){if(!(e instanceof Conflict))throw e;}}throw new Conflict('Progress is safe. Sync could not settle during simultaneous changes; it will retry.');}
export async function synchronize(owner:string){const token=await acquireSyncLease(owner);if(!token)return {running:true};try{const base=await load(owner),s=structuredClone(base),now=Date.now();for(const provider of ['leetcode','codeforces','github']){const c=s.connections.find(c=>c.id===provider)!;if(c.nextSync&&Date.parse(c.nextSync)>now)continue;const interval=provider==='github'?30*60000:15*60000;if(c.lastSync&&now-Date.parse(c.lastSync)<interval)continue;await refreshProvider(s,owner,provider);c.syncFailures=c.status==='error'?(c.syncFailures||0)+1:0;c.nextSync=new Date(Date.now()+(c.status==='error'?Math.min(6*3600000,interval*2**Math.min(c.syncFailures,5)):interval)).toISOString();}
 if(s.settings.calendars.length){const c=s.connections.find(c=>c.id==='icloud')!;if(!c.lastSync||now-Date.parse(c.lastSync)>30*60000)await refreshCalendar(s);}
 const currentDay=today();if(s.setupAcknowledged&&currentDay>=s.settings.startDate&&s.tasks.some(t=>t.date<currentDay&&!complete(t)&&t.scope!=='Optional'&&remaining(t)>0)&&!s.proposals.some(p=>p.status==='pending'&&p.planningVersion===planningFingerprint(s))){for(const old of s.proposals.filter(p=>p.status==='pending')){old.status='rejected';old.context='Superseded after progress or capacity changed; the latest proposal uses current evidence.';}s.proposals.push(createProposal(s,currentDay,'Unfinished work detected automatically. Review suitable buffers and continuation blocks before dates change.'));}
 for(const a of s.attempts.filter(learningAttempt))registerObservedProblem(s,a);
 await settleAttemptTiming(s,owner);await expireReplay(owner);
 for(const a of s.attempts){if(a.review?.comparedTo&&s.attempts.some(b=>b.id===a.review!.comparedTo&&!learningAttempt(b)))delete a.review;}
 for(const a of s.attempts)queueEditorialRepair(s,a);
 await runJobs(s);await runAnalysis(s,owner);
 await processReminders(s);
 const changed=JSON.stringify(base)!==JSON.stringify(s);if(changed)await persistObservation(owner,base,s,'Automatic synchronization');return {running:false,changed,pending:s.jobs.filter(j=>j.status!=='done').length,connections:s.connections.map(c=>({id:c.id,status:c.status,lastSync:c.lastSync,nextSync:c.nextSync}))};
 }finally{await releaseSyncLease(owner,token);}}

async function processReminders(s:Workspace){if(s.settings.reminders&&s.notifications.length){const local=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date()),[h,m]=local.split(':').map(Number);const reminders=[{time:s.settings.startReminder,title:'A clear start',body:'Review today’s capacity and choose your next ready task.'},{time:s.settings.endReminder,title:'Close the learning loop',body:'Save your reflection and review unfinished work.'},...(weekday(today())===0?[{time:s.settings.reviewReminder,title:'Your Sunday review',body:'Review this week’s evidence and choose a useful next step.'}]:[])];for(const reminder of reminders){const [rh,rm]=reminder.time.split(':').map(Number),delta=h*60+m-rh*60-rm,tag=today()+':'+reminder.time;if(delta>=0&&delta<30&&!s.audit.some(a=>a.action==='Reminder '+tag)){const delivered=await sendNotifications(s,{...reminder,tag,url:reminder.title.includes('Sunday')?'/?view=review':'/'});if(delivered)s.audit.push({id:crypto.randomUUID(),at:new Date().toISOString(),action:'Reminder '+tag});}}}}
export async function synchronizeReminders(owner:string){const token=await acquireSyncLease(owner);if(!token)return {running:true};try{const base=await load(owner),s=structuredClone(base);await processReminders(s);const changed=JSON.stringify(base)!==JSON.stringify(s);if(changed)await persistObservation(owner,base,s,'Scheduled reminders');return {running:false,changed,devices:s.notifications.length};}finally{await releaseSyncLease(owner,token);}}
