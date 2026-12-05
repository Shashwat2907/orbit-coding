-- Independent server storage; no learning data or Auth identities are migrated.
-- This private schema preserves the domain records during the independent cutover.
-- orbit_private already serves legacy evidence RPCs with authenticated USAGE.
-- Keep those functions/grants intact; native server records live separately here.
create schema orbit_runtime;
revoke all on schema orbit_runtime from public, anon, authenticated;

create table orbit_runtime.workspaces (
  owner uuid primary key references auth.users(id),
  revision integer not null check (revision > 0),
  metadata jsonb not null check (jsonb_typeof(metadata) = 'object'),
  updated_at timestamptz not null default now()
);
create table orbit_runtime.records (
  owner uuid not null references orbit_runtime.workspaces(owner),
  kind text not null check (kind in ('development','tasks','problems','checks',
    'attempts','sessions','messages','insights','proposals','jobs','connections',
    'studyBlocks','audit','searchIndex','notifications')),
  id text not null,
  position integer not null check (position >= 0),
  version integer not null default 1 check (version > 0),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  occurred_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (owner,kind,id)
);
create index records_order on orbit_runtime.records(owner,kind,position);
create unique index attempts_provider_identity on orbit_runtime.records
  (owner,(data->>'provider'),(data->>'providerId')) where kind='attempts';
create index records_history on orbit_runtime.records(owner,kind,occurred_at,id);
create index records_conversation on orbit_runtime.records(owner,(data->>'conversationId'),occurred_at,id) where kind='messages';
create unique index sessions_one_active on orbit_runtime.records(owner)
  where kind='sessions' and data->>'endedAt' is null;

-- Private tables have no browser grants, including metadata with sealed secrets.
-- A restricted server connection sets this context from the verified owner for
-- each transaction; it must never accept owner IDs from request bodies.
alter table orbit_runtime.workspaces enable row level security;
alter table orbit_runtime.workspaces force row level security;
alter table orbit_runtime.records enable row level security;
alter table orbit_runtime.records force row level security;
create policy workspace_owner on orbit_runtime.workspaces for all
  using (owner = nullif(current_setting('orbit.owner_id',true),'')::uuid)
  with check (owner = nullif(current_setting('orbit.owner_id',true),'')::uuid);
create policy record_owner on orbit_runtime.records for all
  using (owner = nullif(current_setting('orbit.owner_id',true),'')::uuid)
  with check (owner = nullif(current_setting('orbit.owner_id',true),'')::uuid);
revoke all on all tables in schema orbit_runtime from public, anon, authenticated;

-- Durable privacy cleanup: metadata/activity deletion commits first; private
-- object removal retries outside the transaction without losing its object keys.
create table orbit_runtime.replay_deletions (
  owner uuid not null references orbit_runtime.workspaces(owner),
  object_key text not null check(object_key like owner::text || '/replay/%'),
  queued_at timestamptz not null default now(),
  primary key(owner,object_key)
);
alter table orbit_runtime.replay_deletions enable row level security;
alter table orbit_runtime.replay_deletions force row level security;
create policy replay_deletion_owner on orbit_runtime.replay_deletions for all
  using(owner = nullif(current_setting('orbit.owner_id',true),'')::uuid)
  with check(owner = nullif(current_setting('orbit.owner_id',true),'')::uuid);
revoke all on orbit_runtime.replay_deletions from public, anon, authenticated;
create table orbit_runtime.deleted_editor_episodes (
  owner uuid not null references orbit_runtime.workspaces(owner),
  episode_id uuid not null,
  deleted_at timestamptz not null default now(),
  primary key(owner,episode_id)
);
alter table orbit_runtime.deleted_editor_episodes enable row level security;
alter table orbit_runtime.deleted_editor_episodes force row level security;
create policy deleted_episode_owner on orbit_runtime.deleted_editor_episodes for all
  using(owner = nullif(current_setting('orbit.owner_id',true),'')::uuid)
  with check(owner = nullif(current_setting('orbit.owner_id',true),'')::uuid);
revoke all on orbit_runtime.deleted_editor_episodes from public, anon, authenticated;
create table orbit_runtime.runtime_values (
  owner uuid not null references orbit_runtime.workspaces(owner),
  name text not null check(name in ('speech-model','last-sync','last-reminders','worker-status')),
  data jsonb not null check(jsonb_typeof(data)='object'),
  updated_at timestamptz not null default now(),
  primary key(owner,name)
);
alter table orbit_runtime.runtime_values enable row level security;
alter table orbit_runtime.runtime_values force row level security;
create policy runtime_value_owner on orbit_runtime.runtime_values for all
  using(owner = nullif(current_setting('orbit.owner_id',true),'')::uuid)
  with check(owner = nullif(current_setting('orbit.owner_id',true),'')::uuid);
revoke all on orbit_runtime.runtime_values from public, anon, authenticated;

-- No login role/password is created here. Provision a restricted server role with
-- USAGE on this schema and SELECT/INSERT/UPDATE/DELETE on these tables later.
-- Do not expose this schema through the Data API or give clients that role.

create table orbit_runtime.editor_events (
  owner uuid not null references orbit_runtime.workspaces(owner),
  id uuid not null,
  device_id uuid not null,
  episode_id uuid not null,
  sequence integer not null check(sequence >= 0),
  problem_identity text not null,
  -- Preserve legacy replay provenance and support complete recovery exports.
  problem_url text,
  provider text,
  occurred_at timestamptz not null,
  active_ms integer not null check(active_ms between 0 and 5000),
  engaged_ms integer check(engaged_ms between active_ms and 5000),
  kind text not null check(kind in ('checkpoint','edit','focus','idle','submission_marker')),
  object_key text not null check(object_key like owner::text || '/replay/%'),
  content_hash text not null check(content_hash ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz not null,
  primary key(owner,id),
  unique(owner,device_id,episode_id,sequence)
);
create index replay_problem on orbit_runtime.editor_events(owner,problem_identity,episode_id,sequence);
create index replay_expiry on orbit_runtime.editor_events(owner,expires_at);
create table orbit_runtime.editing_activity (
  owner uuid not null references orbit_runtime.workspaces(owner),
  day date not null,
  version integer not null default 1,
  seconds integer not null default 0 check(seconds between 0 and 86400),
  intervals jsonb not null default '[]' check(jsonb_typeof(intervals)='array'),
  primary key(owner,day)
);
create table orbit_runtime.sync_leases (
  owner uuid primary key references orbit_runtime.workspaces(owner),
  token uuid not null,
  expires_at timestamptz not null
);
alter table orbit_runtime.editor_events enable row level security;
alter table orbit_runtime.editor_events force row level security;
alter table orbit_runtime.editing_activity enable row level security;
alter table orbit_runtime.editing_activity force row level security;
alter table orbit_runtime.sync_leases enable row level security;
alter table orbit_runtime.sync_leases force row level security;
create policy event_owner on orbit_runtime.editor_events for all
  using(owner = nullif(current_setting('orbit.owner_id',true),'')::uuid)
  with check(owner = nullif(current_setting('orbit.owner_id',true),'')::uuid);
create policy activity_owner on orbit_runtime.editing_activity for all
  using(owner = nullif(current_setting('orbit.owner_id',true),'')::uuid)
  with check(owner = nullif(current_setting('orbit.owner_id',true),'')::uuid);
create policy lease_owner on orbit_runtime.sync_leases for all
  using(owner = nullif(current_setting('orbit.owner_id',true),'')::uuid)
  with check(owner = nullif(current_setting('orbit.owner_id',true),'')::uuid);
revoke all on all tables in schema orbit_runtime from public, anon, authenticated;

-- No password is stored in migration history. Activate the login separately.
create role orbit_app nologin nosuperuser nocreatedb nocreaterole noinherit nobypassrls connection limit 20;
alter role orbit_app set search_path = pg_catalog;
grant usage on schema orbit_runtime to orbit_app;
grant select,insert,update,delete on all tables in schema orbit_runtime to orbit_app;
