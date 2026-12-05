-- Optional aggregate accounting. No source, SQL text, credentials or query parameters.
create table orbit_runtime.transfer_usage (
 owner uuid not null references orbit_runtime.workspaces(owner),
 period date not null check(extract(day from period)=1),
 process_id uuid not null,
 returned_bytes bigint not null check(returned_bytes between 0 and 9007199254740991),
 queries bigint not null check(queries between 0 and 9007199254740991),
 transactions bigint not null check(transactions between 0 and 9007199254740991),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 primary key(owner,period,process_id)
);
alter table orbit_runtime.transfer_usage enable row level security;
alter table orbit_runtime.transfer_usage force row level security;
create policy transfer_usage_owner on orbit_runtime.transfer_usage for all
 using(owner=nullif((select current_setting('orbit.owner_id',true)),'')::uuid)
 with check(owner=nullif((select current_setting('orbit.owner_id',true)),'')::uuid);
revoke all on orbit_runtime.transfer_usage from public;
grant select,insert,update on orbit_runtime.transfer_usage to orbit_app;
