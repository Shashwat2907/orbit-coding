import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
const base='http://localhost:5173';async function call(path,body,method){const r=await fetch(base+'/api/'+path,{method:method|| (body?'POST':'GET'),headers:{Cookie:'__sites_local_auth=1',...(body?{'Content-Type':'application/json','Origin':base}:{})},body:body?JSON.stringify(body):undefined});const data=await r.json();return {status:r.status,data};}
let s=(await call('workspace')).data;assert(s.tasks.length===739);const backup=(await call('export')).data;mkdirSync('local-data',{recursive:true});writeFileSync('local-data/verification-before.json',JSON.stringify(backup));let latest=s.revision;const task=s.tasks.find(t=>t.id==='T0001');
try{
 const prior=s.sessions.find(x=>!x.endedAt);if(prior){const closed=await call('sessions',{revision:latest,action:'finish',sessionId:prior.id,actualMinutes:prior.seconds/60,assistance:prior.assistance||'Unknown',reflection:prior.reflection||''});assert.equal(closed.status,200);s=closed.data;latest=s.revision;}
 const captureId='local-test-'+crypto.randomUUID();
 let r=await call('sessions',{revision:latest,action:'start',taskId:task.id});assert.equal(r.status,200);s=r.data;latest=s.revision;const session=s.sessions.find(x=>!x.endedAt);
 r=await call('sessions',{revision:latest,action:'start',taskId:task.id});assert.notEqual(r.status,200,'two simultaneous sessions must fail');
 r=await call('sessions',{revision:latest,action:'pause',sessionId:session.id});assert.equal(r.status,200);s=r.data;latest=s.revision;
 r=await call('capture',{provider:'manual',providerId:captureId,title:'Local validation fixture',problemUrl:task.resource,verdict:'Wrong Answer',timestamp:new Date().toISOString(),language:'C++',code:'int main(){ return 1; }'});assert.equal(r.status,200);s=r.data;latest=s.revision;const attempt=s.attempts.find(a=>a.providerId===captureId);
 r=await call('capture',{provider:'manual',providerId:attempt.providerId,title:attempt.title,problemUrl:task.resource,verdict:'Wrong Answer',timestamp:attempt.timestamp,language:'C++',code:'int main(){ return 1; }'});assert.equal(r.data.duplicate,true);
 r=await call('tracker?attempt='+attempt.id);assert.equal(r.data.code,'int main(){ return 1; }');
 r=await call('sessions',{revision:latest,action:'finish',sessionId:session.id,actualMinutes:12,assistance:'Assisted',reflection:'Local validation fixture; not a real learning outcome.'});assert.equal(r.status,200);s=r.data;latest=s.revision;assert.equal(s.sessions.find(x=>x.id===session.id).seconds,720);assert.equal(s.attempts.find(x=>x.id===attempt.id).assistance,'Assisted');assert(s.jobs.some(j=>j.kind==='sheets'&&j.status==='pending'));
 r=await call('tasks',{revision:latest-1,id:task.id,notes:'stale edit'},'PATCH');assert.equal(r.status,409);
 r=await call('coach',{revision:latest,text:'Local validation: explain an integer boundary without hints.',intent:'complexity',fullSolution:false});assert.equal(r.status,200);s=r.data;latest=s.revision;assert(s.messages.at(-1).pending);assert(s.jobs.some(j=>j.kind==='coaching'&&j.status==='failed'));
 const exported=(await call('export')).data;assert(!exported.workspace._credentials);assert.equal(exported.codes[attempt.id],'int main(){ return 1; }');
 r=await call('restore',{revision:latest,backup:exported});assert.equal(r.status,200);s=r.data;latest=s.revision;assert.equal((await call('tracker?attempt='+attempt.id)).data.code,'int main(){ return 1; }');
 const bad=structuredClone(exported);bad.workspace.tasks[0].prerequisite='nonexistent';r=await call('restore',{revision:latest,backup:bad});assert.notEqual(r.status,200);
 console.log('PASS: durable sessions, duplicate timer rejection, code storage, attempt deduplication, assistance, atomic outbox, stale edits, queued coaching, export and restore, invalid archive rejection.');
}finally{latest=(await call('workspace')).data.revision;const r=await call('restore',{revision:latest,backup});assert.equal(r.status,200,'Restore original local data');console.log('Original local workspace restored.');}
