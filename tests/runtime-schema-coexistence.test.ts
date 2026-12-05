import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {inspectPostgresStorage} from '../lib/server/postgres-readiness.ts';
import {PostgresWorkspaceRepository,type TransactionalSql} from '../lib/server/postgres-repository.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';

const alice='00000000-0000-4000-8000-000000000001',problem='00000000-0000-4000-8000-000000000003';
test('native migration preserves existing authenticated evidence RPCs while keeping runtime records private',async()=>{
 const db=new PGlite();try {
  await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);
   CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
   GRANT USAGE ON SCHEMA auth TO authenticated;
   CREATE FUNCTION public.rls_auto_enable() RETURNS event_trigger LANGUAGE plpgsql AS $$ BEGIN END $$;`);
  for(const name of ['20261010034314_learning_evidence.sql','20261010034624_evidence_access_and_indexes.sql','20261016172656_independent_runtime.sql','20261016172958_cache_runtime_owner_policies.sql','20261016173333_align_runtime_policy_checks.sql'])await db.exec(await readFile('supabase/migrations/'+name,'utf8'));
  const policies=(await db.query<{qual:string;with_check:string}>("SELECT qual,with_check FROM pg_policies WHERE schemaname='orbit_runtime'")).rows;
  assert.equal(policies.length,8);for(const policy of policies){assert.match(policy.qual,/SELECT/);assert.match(policy.with_check,/SELECT/);}
  await db.query('INSERT INTO auth.users VALUES($1)',[alice]);
  await db.query("INSERT INTO public.problem_catalog(id,provider,provider_key,title,url) VALUES($1,'leetcode','two-sum','Two Sum','https://leetcode.com/problems/two-sum/')",[problem]);
  await db.exec('SET ROLE authenticated');
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[alice]);
  const note=(await db.query<{body:string}>('SELECT body FROM public.save_problem_note($1,$2,0)',[problem,'Keep my existing notes'])).rows[0];assert.equal(note.body,'Keep my existing notes');
  await assert.rejects(db.query('SELECT * FROM orbit_runtime.workspaces'));
  await db.exec('RESET ROLE;SET ROLE orbit_app');
  const sql=db as unknown as TransactionalSql;assert.equal((await inspectPostgresStorage(sql)).tables,8);
  const repo=new PostgresWorkspaceRepository(sql);assert(await repo.initialize(alice,initialWorkspace()));
  assert.equal((await repo.load(alice))!.revision,1);
  await assert.rejects(db.query('SELECT * FROM public.problem_notes'));
  const role=(await db.query<{rolcanlogin:boolean;rolbypassrls:boolean;rolcreaterole:boolean}>("SELECT rolcanlogin,rolbypassrls,rolcreaterole FROM pg_roles WHERE rolname='orbit_app'")).rows[0];
  assert.deepEqual(role,{rolcanlogin:false,rolbypassrls:false,rolcreaterole:false});
 }finally{await db.close();}
});
