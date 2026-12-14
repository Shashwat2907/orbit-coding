import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {PostgresWorkspaceRepository} from '../../lib/server/postgres-repository.ts';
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
  state._credentials={GEMINI_API_KEY:'retired-fixture-key-must-not-be-read'};
  state.attempts=[{id:'a',provider:'leetcode',providerId:'123',title:'Sum',problemUrl:'https://leetcode.com/problems/sum/',verdict:'Accepted',timestamp:new Date().toISOString(),language:'cpp',codeKey:owner+'/attempts/a.txt',assistance:'Unknown'}];
  state.problems=[{id:'p',url:state.attempts[0].problemUrl,title:'Sum',difficulty:'Easy',topic:'Arrays',pattern:'Accumulation',assistance:'Unknown',notes:'My note',lastSolved:'',submissionUrl:'',timeReported:'',source:'Observed leetcode submission',revision:'No',sourceRow:0,statement:'Return the sum of elements.',editorialEdits:{a:{text:'My edition',version:1,updatedAt:'before'}}}];
  state.jobs=[{id:'analysis',kind:'analysis',payload:{attemptId:'a'},status:'pending',attempts:0,nextAt:new Date(0).toISOString()}];
  await repository.initialize(owner,state);
}else await db.exec('SET ROLE orbit_app');
let calls=0;
async function summary() {
 const s=await repository.load(owner);
 const data={calls,status:s.jobs[0].status,attempts:s.jobs[0].attempts,analysisUses:s.aiUsage.operations?.analysis||0,claimed:!!s.activeCoachRequest,editorialParts:s.attempts[0].review?.editorial.length||0,edition:s.problems[0].editorialEdits.a.text,note:s.problems[0].notes};
 writeFileSync(process.env.ORBIT_WORKER_FIXTURE_RESULT,JSON.stringify(data),{flag:'wx',mode:0o600});
}
globalThis.fetch=async(input)=>{
 const url=new URL(typeof input==='string'?input:input.url);
 if(url.hostname==='generativelanguage.googleapis.com')calls++;
 assert.equal(url.hostname,'leetcode.com','The scheduled worker must never contact an AI provider.');
 assert.equal(url.pathname,'/graphql');
 return Response.json({data:{question:{title:'Sum',difficulty:'Easy',topicTags:[{name:'Array'}]}}});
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
 return {storage:{getBucket:async()=>{if(process.env.ORBIT_WORKER_FIXTURE_WAIT==='1')await new Promise(resolve=>setTimeout(resolve,1200));return {data:{public:false},error:null};},from:()=>({
  download:async key=>key===owner+'/attempts/a.txt'?{data:new Blob([code]),error:null}:{data:null,error:{statusCode:'404'}},
  remove:async()=>({error:null}),upload:async()=>{throw new Error('Unexpected upload in worker fixture.');},
 })}};
}
