-- Disposable/local installation candidate. Never applied automatically at startup.
-- Install as a migration owner; orbit_auth_app gets DML only (see grants below).
create schema orbit_auth;
revoke all on schema orbit_auth from public;
create table orbit_auth.users (
  id uuid primary key default gen_random_uuid(), name text not null, email text not null,
  email_verified boolean not null default false, image text,
  created_at timestamptz not null, updated_at timestamptz not null
);
create unique index auth_email_unique on orbit_auth.users(email);
create table orbit_auth.sessions (
  id uuid primary key default gen_random_uuid(), expires_at timestamptz not null, token text not null,
  created_at timestamptz not null, updated_at timestamptz not null,
  ip_address text, user_agent text, user_id uuid not null references orbit_auth.users(id) on delete cascade
);
create unique index auth_session_token_unique on orbit_auth.sessions(token);
create index auth_sessions_user on orbit_auth.sessions(user_id);
create table orbit_auth.accounts (
  id uuid primary key default gen_random_uuid(), account_id text not null, provider_id text not null,
  user_id uuid not null references orbit_auth.users(id) on delete cascade,
  access_token text, refresh_token text, id_token text,
  access_token_expires_at timestamptz, refresh_token_expires_at timestamptz,
  scope text, password text, created_at timestamptz not null, updated_at timestamptz not null
);
create index auth_accounts_user on orbit_auth.accounts(user_id);
create unique index auth_provider_account_unique on orbit_auth.accounts(provider_id,account_id);
create table orbit_auth.verifications (
  id uuid primary key default gen_random_uuid(), identifier text not null, value text not null,
  expires_at timestamptz not null, created_at timestamptz not null, updated_at timestamptz not null
);
create index auth_verification_identifier on orbit_auth.verifications(identifier);
create table orbit_auth.rate_limits (
  id uuid primary key default gen_random_uuid(), key text not null, count integer not null, last_request bigint not null
);
create unique index auth_rate_key_unique on orbit_auth.rate_limits(key);
create table orbit_auth.mail_outbox (
 id uuid primary key default gen_random_uuid(),
 payload jsonb, status text not null default 'pending' check(status in ('pending','sending','sent','failed')),
 attempts integer not null default 0 check(attempts between 0 and 5),
 next_at timestamptz not null default now(),expires_at timestamptz not null,
 claim uuid,claimed_until timestamptz,created_at timestamptz not null default now(),sent_at timestamptz,
 check((status in ('pending','sending') and payload is not null) or (status in ('sent','failed') and payload is null))
);
create index auth_mail_due on orbit_auth.mail_outbox(next_at,id) where status in ('pending','sending');
create table orbit_auth.mail_delivery_budget(day date primary key,used integer not null check(used>=0));
revoke all on all tables in schema orbit_auth from public;
-- The login/password for this NOINHERIT role is provisioned privately by the
-- operator. Never grant this role to orbit_app or a browser-accessible role.
create role orbit_auth_app nologin noinherit nosuperuser nocreatedb nocreaterole nobypassrls;
grant usage on schema orbit_auth to orbit_auth_app;
grant select,insert,update,delete on all tables in schema orbit_auth to orbit_auth_app;
