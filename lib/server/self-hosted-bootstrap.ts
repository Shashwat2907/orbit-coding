/** Compose the reviewed schemas for a NEW, dedicated PostgreSQL database only.
 * Nothing in the application calls this or installs schema at startup. Keep one
 * canonical workspace schema; fail if its identity/grant boundary changes. */
export function selfHostedBootstrapSql(authSql: string, workspaceSql: string,objectSql='') {
  const foreignKey = 'owner uuid primary key references auth.users(id)';
  const browserGrants = 'from public, anon, authenticated';
  if (workspaceSql.split(foreignKey).length !== 2 || workspaceSql.split(browserGrants).length !== 7
    || !authSql.includes('create schema orbit_auth;') || !authSql.includes('create role orbit_auth_app nologin')) {
    throw new Error('The standalone schema template changed; review its identity and privilege boundaries.');
  }
  const owned = workspaceSql.replace(foreignKey, 'owner uuid primary key references orbit_auth.users(id)').replaceAll(browserGrants, 'from public');
  const statements = owned.replace(/--[^\n]*/g, '');
  if (/\bauth\./.test(statements) || /\b(?:anon|authenticated)\b/.test(statements)) throw new Error('Unexpected hosted identity dependency in standalone schema.');
  return `-- Orbit standalone bootstrap: reviewed operator install into a fresh database.
-- No passwords, existing data rewrites, browser grants or provider API calls.
begin;
do $orbit$
begin
  if exists(select 1 from pg_namespace where nspname in ('auth','orbit_auth','orbit_runtime'))
    or exists(select 1 from pg_roles where rolname in ('orbit_app','orbit_auth_app')) then
    raise exception 'Target is not a fresh standalone Orbit database/role namespace.';
  end if;
end $orbit$;
create role orbit_app nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
${authSql}
${owned}
grant usage on schema orbit_runtime to orbit_app;
grant select,insert,update,delete on all tables in schema orbit_runtime to orbit_app;
-- Revoke the default shared-schema creation grant on older PostgreSQL installs.
revoke create on schema public from public;
${objectSql}
commit;
`;
}
