-- Phase 1: normalized learning evidence. This does not migrate Sites identities.
-- Application cutover requires verified Supabase Auth and an explicit owner mapping.
begin;
create schema if not exists orbit_private;
revoke all on schema orbit_private from public,anon;
grant usage on schema orbit_private to authenticated;
create table public.learner_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default '', timezone text not null default 'Asia/Kolkata',
 replay_retention_days integer not null default 90 check (replay_retention_days=90),
 created_at timestamptz not null default now()
);
create table public.coding_accounts (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 provider text not null check(provider in ('leetcode','codeforces','github')),
 handle text not null check(length(handle) between 1 and 100),
 coverage jsonb not null default '{}', last_synced_at timestamptz,
 unique(user_id,provider),unique(user_id,id)
);
create table public.problem_catalog (
 id uuid primary key default gen_random_uuid(), provider text not null check(provider in ('leetcode','codeforces')),
 provider_key text not null, title text not null, url text not null,
 difficulty text, topics text[] not null default '{}',
 unique(provider,provider_key)
);
create table public.learning_episodes (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 problem_id uuid not null references public.problem_catalog(id),
 purpose text not null default 'unknown' check(purpose in ('initial','revision','practice','contest','unknown')),
 purpose_source text not null default 'unknown' check(purpose_source in ('user','scheduled_task','inferred','unknown')),
 started_at timestamptz not null, ended_at timestamptz,
 active_seconds integer not null default 0 check(active_seconds>=0),
 timing_source text not null default 'unknown' check(timing_source in ('editor_activity','timer','reported','unknown')),
 check(ended_at is null or ended_at>=started_at),unique(user_id,id),unique(user_id,id,problem_id)
);
create table public.problem_notes (
 user_id uuid not null references auth.users(id) on delete cascade,
 problem_id uuid not null references public.problem_catalog(id),
 body text not null default '' check(length(body)<=10000),version integer not null default 1 check(version>0),
 updated_at timestamptz not null default now(),primary key(user_id,problem_id)
);
create table public.submissions (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 account_id uuid not null,problem_id uuid not null references public.problem_catalog(id),episode_id uuid,
 provider_submission_id text not null,submitted_at timestamptz not null,
 verdict text not null,verdict_history jsonb not null default '[]',language text,
 code_object_key text,code_sha256 text,runtime_ms numeric check(runtime_ms>=0),memory_bytes bigint check(memory_bytes>=0),
 assistance text not null default 'unknown' check(assistance in ('independent','assisted','unknown')),
 source text not null check(source in ('extension','provider_api','historical_import')),
 recorded_at timestamptz not null default now(),
 foreign key(user_id,account_id) references public.coding_accounts(user_id,id),
 foreign key(user_id,episode_id,problem_id) references public.learning_episodes(user_id,id,problem_id),
 unique(user_id,account_id,provider_submission_id),unique(user_id,id),unique(user_id,id,problem_id),
 check(code_object_key is null or code_object_key like user_id::text||'/%')
);
create index submissions_problem_timeline on public.submissions(user_id,problem_id,submitted_at desc,id desc);
create index submissions_profile_activity on public.submissions(user_id,submitted_at desc) include(account_id,problem_id,verdict);
create table public.editor_events (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 episode_id uuid not null,device_id uuid not null,event_id uuid not null,sequence bigint not null check(sequence>=0),
 occurred_at timestamptz not null,received_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '90 days',
 kind text not null check(kind in ('checkpoint','edit','focus','idle','submission_marker')),
 object_key text,payload jsonb not null default '{}',
 foreign key(user_id,episode_id) references public.learning_episodes(user_id,id) on delete cascade,
 unique(user_id,device_id,event_id),unique(user_id,device_id,episode_id,sequence),
 check(expires_at<=received_at+interval '90 days'),
 check(object_key is null or object_key like user_id::text||'/%')
);
create index editor_events_playback on public.editor_events(user_id,episode_id,sequence);
create index editor_events_expiry on public.editor_events(expires_at);
create table public.learning_findings (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 problem_id uuid not null references public.problem_catalog(id),
 category text not null check(category in ('debugging','strategy','complexity','recall','assistance','testing','development')),
 title text not null,observation text not null,next_step text not null,
 confidence text not null check(confidence in ('observed','inferred','unverified')),
 uncertainty text not null,model_version text,correction text,
 status text not null default 'current' check(status in ('current','disputed','superseded')),
 created_at timestamptz not null default now(),unique(user_id,id),unique(user_id,id,problem_id)
);
create table public.finding_submission_evidence (
 user_id uuid not null,problem_id uuid not null,finding_id uuid not null,submission_id uuid not null,
 primary key(user_id,finding_id,submission_id),
 foreign key(user_id,finding_id,problem_id) references public.learning_findings(user_id,id,problem_id) on delete cascade,
 foreign key(user_id,submission_id,problem_id) references public.submissions(user_id,id,problem_id) on delete cascade
);
create table public.learning_outbox (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check(kind in ('analyze_submission','mirror_sheet','delete_replay_object')),
 idempotency_key text not null,payload jsonb not null,
 state text not null default 'pending' check(state in ('pending','running','done','retry','needs_setup','failed')),
 attempts integer not null default 0,available_at timestamptz not null default now(),leased_until timestamptz,
 last_error text,created_at timestamptz not null default now(),unique(user_id,kind,idempotency_key)
);
create index learning_outbox_ready on public.learning_outbox(state,available_at) where state in ('pending','retry');
-- Users can read their evidence; ingestion and derived facts are server-owned.
-- No service-role key belongs in a browser or extension.
DO $$ declare tbl text; begin
 foreach tbl in array array['learner_profiles','coding_accounts','learning_episodes','problem_notes','submissions','editor_events','learning_findings','finding_submission_evidence','learning_outbox'] loop
 execute format('alter table public.%I enable row level security',tbl);
 execute format('create policy owner_read on public.%I for select to authenticated using ((select auth.uid())=user_id)',tbl);
 execute format('revoke all on public.%I from authenticated',tbl);
 execute format('grant select on public.%I to authenticated',tbl);
 execute format('revoke all on public.%I from anon',tbl);
 end loop;
end $$;
alter table public.problem_catalog enable row level security;
create policy catalog_read on public.problem_catalog for select to authenticated using(true);
revoke all on public.problem_catalog from authenticated;
grant select on public.problem_catalog to authenticated;
revoke all on public.problem_catalog from anon;
-- Editable notes retain optimistic concurrency via a single authenticated RPC.
create function orbit_private.save_problem_note(p_problem_id uuid,p_body text,p_expected_version integer)
returns public.problem_notes language plpgsql security definer set search_path='' as $$
declare result public.problem_notes; uid uuid:=auth.uid(); begin
 if uid is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if p_expected_version=0 then
 insert into public.problem_notes(user_id,problem_id,body) values(uid,p_problem_id,p_body)
 on conflict do nothing returning * into result;
 else
 update public.problem_notes set body=p_body,version=version+1,updated_at=now()
 where user_id=uid and problem_id=p_problem_id and version=p_expected_version returning * into result;
 end if;
 if result.user_id is null then raise exception 'Note changed on another device' using errcode='40001'; end if;
 return result;
end $$;
revoke all on function orbit_private.save_problem_note(uuid,text,integer) from public,anon;
grant execute on function orbit_private.save_problem_note(uuid,text,integer) to authenticated;
create function public.save_problem_note(p_problem_id uuid,p_body text,p_expected_version integer)
returns public.problem_notes language sql security invoker set search_path='' as $$
select orbit_private.save_problem_note(p_problem_id,p_body,p_expected_version);
$$;
revoke all on function public.save_problem_note(uuid,text,integer) from public,anon;
grant execute on function public.save_problem_note(uuid,text,integer) to authenticated;
-- Analysis queue creation shares the submission transaction. Enrichment is analyzed once per code hash.
create function orbit_private.enqueue_submission_analysis() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.code_sha256 is not null and new.code_object_key is not null then
 insert into public.learning_outbox(user_id,kind,idempotency_key,payload)
 values(new.user_id,'analyze_submission',new.id::text||':'||new.code_sha256,jsonb_build_object('submissionId',new.id,'codeHash',new.code_sha256)) on conflict do nothing;
 end if;
 return new;
end $$;
revoke all on function orbit_private.enqueue_submission_analysis() from public,anon,authenticated;
create trigger analyze_captured_code after insert or update of code_sha256,code_object_key on public.submissions
for each row execute function orbit_private.enqueue_submission_analysis();
commit;
