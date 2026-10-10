import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
test('Postgres schema isolates users, guards notes, deduplicates submissions and queues code analysis atomically',async()=>{
 const db=new PGlite();
 try{
 await db.exec(`create role anon; create role authenticated; create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;`);
 await db.exec(await readFile(new URL('../supabase/migrations/202610090001_learning_evidence.sql',import.meta.url),'utf8'));
 const u='00000000-0000-4000-8000-000000000001',v='00000000-0000-4000-8000-000000000002';
 await db.query('insert into auth.users values ($1),($2)',[u,v]);
 const problem=(await db.query("insert into problem_catalog(provider,provider_key,title,url) values('leetcode','two-sum','Two Sum','https://leetcode.com/problems/two-sum/') returning id")).rows[0].id;
 const account=(await db.query("insert into coding_accounts(user_id,provider,handle) values($1,'leetcode','learner') returning id",[u])).rows[0].id;
 const episode=(await db.query("insert into learning_episodes(user_id,problem_id,started_at) values($1,$2,now()) returning id",[u,problem])).rows[0].id;
 const otherEpisode=(await db.query("insert into learning_episodes(user_id,problem_id,started_at) values($1,$2,now()) returning id",[v,problem])).rows[0].id;
 const sql="insert into submissions(user_id,account_id,problem_id,episode_id,provider_submission_id,submitted_at,verdict,source,code_object_key,code_sha256) values($1,$2,$3,$4,'123',now(),'Accepted','extension',$5,'hash')";
 await assert.rejects(db.query(sql,[u,account,problem,otherEpisode,u+'/code/1']));
 await db.query(sql,[u,account,problem,episode,u+'/code/1']);
 await assert.rejects(db.query(sql,[u,account,problem,episode,u+'/code/1']));
 assert.equal((await db.query('select count(*)::int as n from learning_outbox')).rows[0].n,1);
 await db.exec(`set role authenticated; set request.jwt.claim.sub='${v}';`);
 assert.equal((await db.query('select * from submissions')).rows.length,0);
 assert.equal((await db.query('select * from learning_outbox')).rows.length,0);
 await assert.rejects(db.query("insert into problem_notes(user_id,problem_id,body) values($1,$2,'bypass')",[u,problem]));
 await db.exec(`set request.jwt.claim.sub='${u}';`);
 assert.equal((await db.query('select * from submissions')).rows.length,1);
 await db.query("select public.save_problem_note($1,'first',0)",[problem]);
 await assert.rejects(db.query("select public.save_problem_note($1,'stale',0)",[problem]));
 await db.query("select public.save_problem_note($1,'second',1)",[problem]);
 assert.equal((await db.query('select version from problem_notes')).rows[0].version,2);
 }finally{await db.close();}
});
