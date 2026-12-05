/** One-owner, password-preserving migration. Password hashes never leave SQL.
 * The operator consumes the short-lived database-login secret privately, then
 * drops its ungranted delivery table. Existing provider identity stays intact. */
export function ownerLoginMigration(authSql:string){
 if(!authSql.includes('create schema orbit_auth;')||!authSql.includes('create role orbit_auth_app nologin'))throw new Error('Review the authentication schema before migration.');
 return `
do $owner_check$
begin
 if (select count(*) from orbit_runtime.workspaces) <> 1 or
    (select count(*) from orbit_runtime.workspaces w join auth.users u on u.id=w.owner
      where u.email is not null and u.email_confirmed_at is not null
      and u.encrypted_password ~ '^\\$2[aby]\\$(0[4-9]|1[0-4])\\$[./A-Za-z0-9]{53}$') <> 1 then
  raise exception 'Expected one existing verified workspace owner with a supported password.';
 end if;
end $owner_check$;
${authSql}
insert into orbit_auth.users(id,name,email,email_verified,created_at,updated_at)
 select u.id,'Orbit learner',lower(u.email),true,coalesce(u.created_at,now()),coalesce(u.updated_at,now())
 from auth.users u join orbit_runtime.workspaces w on w.owner=u.id;
insert into orbit_auth.accounts(account_id,provider_id,user_id,password,created_at,updated_at)
 select u.id::text,'credential',u.id,u.encrypted_password,now(),now()
 from auth.users u join orbit_runtime.workspaces w on w.owner=u.id;
do $owner_fk$
declare previous_fk text;
begin
 select f.conname into strict previous_fk from pg_constraint f
 where f.conrelid='orbit_runtime.workspaces'::regclass and f.contype='f'
   and f.confrelid='auth.users'::regclass;
 execute format('alter table orbit_runtime.workspaces drop constraint %I',previous_fk);
 alter table orbit_runtime.workspaces add constraint workspaces_owner_fkey foreign key(owner) references orbit_auth.users(id);
end $owner_fk$;
-- Provision the new restricted DB role without placing a plaintext password in
-- migration SQL, output, role metadata or the public/authenticated app schemas.
create table orbit_auth._setup_credential(secret text not null);
revoke all on orbit_auth._setup_credential from public,orbit_app,orbit_auth_app;
do $private_login$
declare generated_secret text := replace(gen_random_uuid()::text || gen_random_uuid()::text,'-','');
begin
 execute format('alter role orbit_auth_app login password %L',generated_secret);
 insert into orbit_auth._setup_credential values(generated_secret);
end $private_login$;
`;
}
