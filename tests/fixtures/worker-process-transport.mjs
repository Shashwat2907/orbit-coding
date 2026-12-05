import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {PostgresWorkspaceRepository,ownedTransaction} from '../../lib/server/postgres-repository.ts';
import {initialWorkspace} from '../../lib/server/initial-workspace-node.ts';
if(process.env.ORBIT_WORKER_FIXTURE!=='1')throw new Error('Worker fixture requires explicit test mode.');
const owner='00000000-0000-4000-8000-000000000001',code='#include <vector>\nclass Solution {public: int sum(std::vector<int>& nums){int out=0;for(int n:nums)out+=n;return out;}};';
const db=new PGlite(process.env.ORBIT_WORKER_FIXTURE_DB),repository=new PostgresWorkspaceRepository(db);
const schema=await db.query("SELECT 1 FROM pg_namespace WHERE nspname='orbit_runtime'");
if(!schema.rows.length) {
  await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE orbit_app; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);');
  await db.exec(readFileSync('lib/server/postgres-workspace.sql','utf8'));
  await db.query('INSERT INTO auth.users VALUES($1)',[owner]);
  await db.exec('GRANT USAGE ON SCHEMA orbit_runtime TO orbit_app; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA orbit_runtime TO orbit_app; SET ROLE orbit_app;');
  const state=initialWorkspace();state.settings.aiConsent=true;
  const iv=new Uint8Array(12).fill(1),key=await crypto.subtle.importKey('raw',Buffer.from(process.env.CREDENTIAL_KEY,'base64'),{name:'AES-GCM'},false,['encrypt']);
  state._credentials={GEMINI_API_KEY:Buffer.from(iv).toString('base64')+'.'+Buffer.from(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode('test-provider-key'))).toString('base64')};
  state.attempts=[{id:'a',provider:'leetcode',providerId:'123',title:'Sum',problemUrl:'https://leetcode.com/problems/sum/',verdict:'Accepted',timestamp:new Date().toISOString(),language:'cpp',codeKey:owner+'/attempts/a.txt',assistance:'Unknown'}];
  state.problems=[{id:'p',url:state.attempts[0].problemUrl,title:'Sum',difficulty:'Easy',topic:'Arrays',pattern:'Accumulation',assistance:'Unknown',notes:'My note',lastSolved:'',submissionUrl:'',timeReported:'',source:'Observed leetcode submission',revision:'No',sourceRow:0,statement:'Return the sum of elements.',editorialEdits:{a:{text:'My edition',version:1,updatedAt:'before'}}}];
  state.jobs=[{id:'analysis',kind:'analysis',payload:{attemptId:'a'},status:'pending',attempts:0,nextAt:new Date(0).toISOString()}];
  await repository.initialize(owner,state);
}else await db.exec('SET ROLE orbit_app');
if(process.env.ORBIT_WORKER_FIXTURE_RECOVER==='1') {
  await ownedTransaction(db,owner,async tx=>{await tx.query("UPDATE orbit_runtime.sync_leases SET expires_at=clock_timestamp()-interval '1 second' WHERE owner=$1",[owner]);});
  const state=await repository.load(owner);if(state.activeCoachRequest)state.activeCoachRequest.expiresAt=new Date(0).toISOString();state.jobs[0].nextAt=new Date(0).toISOString();await repository.commit(owner,state,state.revision);
}
let calls=0;
async function summary() {
 const s=await repository.load(owner);
 const data={calls,status:s.jobs[0].status,attempts:s.jobs[0].attempts,analysisUses:s.aiUsage.operations?.analysis||0,claimed:!!s.activeCoachRequest,editorialParts:s.attempts[0].review?.editorial.length||0,sourcePreserved:s.attempts[0].review?.editorial[2].cpp===code,edition:s.problems[0].editorialEdits.a.text,note:s.problems[0].notes};
 writeFileSync(process.env.ORBIT_WORKER_FIXTURE_RESULT,JSON.stringify(data),{flag:'wx',mode:0o600});
}
globalThis.fetch=async(input,init)=>{
 const url=new URL(typeof input==='string'?input:input.url);if(url.hostname==='leetcode.com'&&url.pathname==='/graphql')return Response.json({data:{question:{title:'Sum',difficulty:'Easy',topicTags:[{name:'Array'}]}}});assert.equal(url.hostname,'generativelanguage.googleapis.com');calls++;
 const s=await repository.load(owner);assert.equal(s.jobs[0].status,'running');assert.equal(s.activeCoachRequest.id,'analysis');assert(s.aiUsage.operations.analysis>=1);
 if(process.env.ORBIT_WORKER_FIXTURE_CRASH==='1'){await summary();await db.close();process.exit(42);}
 if(process.env.ORBIT_WORKER_FIXTURE_WAIT==='1')await new Promise((_resolve,reject)=>{
  const stop=()=>reject(new Error('Synthetic request interrupted.'));
  if(init.signal.aborted)stop();else init.signal.addEventListener('abort',stop,{once:true});
 });
 const result={classification:'baseline',summary:'You accumulate all elements.',changes:[],editorial:['Brute','Better','Optimal'].map(level=>({level,approach:'Linear accumulation',intuition:'Each element contributes to the sum.',explanation:'Add each value to the accumulator.',cpp:code,walkthrough:'For [2,3], out is 0, then 2, then 5; return 5. Empty input returns 0.',time:'O(n)',space:'O(1)',relationship:level==='Optimal'?'submitted':'alternative'})),uncertainty:'Reference code is unexecuted; distinct intermediate complexity is not claimed.',recallPrompt:'Trace an empty input.'};
 assert.match(String(init.body),/Return the sum of elements/);
 return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(result)}]}}]});
};
export class Pool {
 on() {}
 async connect(){return {query:(sql,args)=>{
  if(process.env.ORBIT_WORKER_FIXTURE_FAIL_TICK==='1'&&sql==='SELECT revision FROM orbit_runtime.workspaces WHERE owner=$1')throw new Error('Synthetic tick failure.');
  return db.query(sql,args);
 },release(){}};}
 async end(){await summary();await db.close();}
}
// pg exposes both the named Pool and a default object; Drizzle uses the latter.
const pgFixture = {Pool};
export default pgFixture;
export function createClient() {
 return {storage:{getBucket:async()=>({data:{public:false},error:null}),from:()=>({
  download:async key=>key===owner+'/attempts/a.txt'?{data:new Blob([code]),error:null}:{data:null,error:{statusCode:'404'}},
  remove:async()=>({error:null}),upload:async()=>{throw new Error('Unexpected upload in worker fixture.');},
 })}};
}
