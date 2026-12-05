-- Optional personal-use storage: small code/replay blobs share the owned database.
-- No existing row, source bucket or file is altered by installing this table.
create table orbit_runtime.private_objects (
  owner uuid not null references orbit_runtime.workspaces(owner),
  object_key text not null,
  sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
  content_type text not null check(content_type in ('text/plain','application/json')),
  bytes bytea not null check(octet_length(bytes) <= 5000000),
  created_at timestamptz not null default now(),
  primary key(owner,object_key),
  check(length(object_key) <= 1024 and object_key like owner::text || '/%'),
  check(sha256 = encode(sha256(bytes),'hex'))
);
alter table orbit_runtime.private_objects enable row level security;
alter table orbit_runtime.private_objects force row level security;
create policy private_object_owner on orbit_runtime.private_objects for all
  using(owner = nullif((select current_setting('orbit.owner_id',true)),'')::uuid)
  with check(owner = nullif((select current_setting('orbit.owner_id',true)),'')::uuid);
revoke all on orbit_runtime.private_objects from public;
-- No UPDATE, TRUNCATE, REFERENCES or TRIGGER: published bytes are immutable.
grant select,insert,delete on orbit_runtime.private_objects to orbit_app;
