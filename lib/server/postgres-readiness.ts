import type {TransactionalSql} from './postgres-repository.ts';
const tables = ['workspaces','records','editor_events','editing_activity','sync_leases','replay_deletions','deleted_editor_episodes','runtime_values'];

/** Read catalog permissions only. Never seed, migrate or read user record contents. */
export async function inspectPostgresStorage(db: TransactionalSql) {
  return db.transaction(async tx => {
    const schema = (await tx.query<{usable:boolean; writable:boolean; exposed:boolean}>(`SELECT
      has_schema_privilege(current_user,n.oid,'USAGE') AS usable,
      has_schema_privilege(current_user,n.oid,'CREATE') AS writable,
      (EXISTS(SELECT 1 FROM pg_roles browser WHERE browser.rolname IN ('anon','authenticated')
        AND has_schema_privilege(browser.oid,n.oid,'USAGE'))
       OR EXISTS(SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl WHERE acl.grantee=0)) AS exposed
      FROM pg_namespace n WHERE n.nspname='orbit_runtime'`)).rows[0];
    const rows = (await tx.query<{name:string; enabled:boolean; forced:boolean; owner_access:boolean; usable:boolean; exposed:boolean; dangerous:boolean}>(`SELECT
      c.relname AS name,c.relrowsecurity AS enabled,c.relforcerowsecurity AS forced,
      pg_has_role(current_user,c.relowner,'MEMBER') AS owner_access,
      (has_table_privilege(current_user,c.oid,'SELECT') AND has_table_privilege(current_user,c.oid,'INSERT')
       AND has_table_privilege(current_user,c.oid,'UPDATE') AND has_table_privilege(current_user,c.oid,'DELETE')) AS usable,
      has_table_privilege(current_user,c.oid,'TRUNCATE,REFERENCES,TRIGGER') AS dangerous,
      (EXISTS(SELECT 1 FROM pg_roles browser WHERE browser.rolname IN ('anon','authenticated')
        AND has_table_privilege(browser.oid,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'))
       OR EXISTS(SELECT 1 FROM aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) acl WHERE acl.grantee=0)) AS exposed
      FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='orbit_runtime' AND c.relkind='r' AND c.relname=ANY($1::text[])`,[tables])).rows;
    if (!schema || !schema.usable || schema.writable || schema.exposed || rows.length!==tables.length
      || rows.some(row=>!row.enabled || !row.forced || row.owner_access || !row.usable || row.exposed || row.dangerous)) {
      throw new Error('Independent database schema or permissions are not ready.');
    }
    const worker=(await tx.query<{supported:boolean}>(`SELECT EXISTS(SELECT 1 FROM pg_constraint
      WHERE conrelid='orbit_runtime.runtime_values'::regclass AND contype='c'
      AND position('worker-status' in pg_get_constraintdef(oid))>0) AS supported`)).rows[0];
    if(!worker?.supported)throw new Error('Independent worker status schema is not ready.');
    const provenance=(await tx.query<{count:number}>(`SELECT count(*)::int AS count FROM information_schema.columns
      WHERE table_schema='orbit_runtime' AND table_name='editor_events' AND column_name IN ('problem_url','provider') AND data_type='text'`)).rows[0];
    if(provenance?.count!==2)throw new Error('Independent replay provenance schema is not ready.');
    return {tables:rows.length,privateSchema:true,forcedRowSecurity:true};
  });
}

/** Prove ownership uses our own user directory, not a compatibility auth table. */
export async function inspectSelfHostedStorage(db: TransactionalSql) {
  const storage = await inspectPostgresStorage(db);
  return db.transaction(async tx => {
    const rows = (await tx.query<{schema:string; table:string; local_column:string; remote_column:string; local_count:number; remote_count:number}>(`SELECT
      n.nspname AS schema,c.relname AS table,a.attname AS local_column,b.attname AS remote_column,
      cardinality(f.conkey) AS local_count,cardinality(f.confkey) AS remote_count
      FROM pg_constraint f JOIN pg_class c ON c.oid=f.confrelid JOIN pg_namespace n ON n.oid=c.relnamespace
      JOIN pg_attribute a ON a.attrelid=f.conrelid AND a.attnum=f.conkey[1]
      JOIN pg_attribute b ON b.attrelid=f.confrelid AND b.attnum=f.confkey[1]
      WHERE f.conrelid='orbit_runtime.workspaces'::regclass AND f.contype='f'`)).rows;
    if (rows.length !== 1 || rows[0].schema !== 'orbit_auth' || rows[0].table !== 'users'
      || rows[0].local_column !== 'owner' || rows[0].remote_column !== 'id' || rows[0].local_count !== 1 || rows[0].remote_count !== 1) {
      throw new Error('Standalone workspace ownership is not connected to the self-hosted directory.');
    }
    const access = (await tx.query<{auth_access:boolean}>(`SELECT has_schema_privilege(current_user,'orbit_auth','USAGE,CREATE') AS auth_access`)).rows[0];
    if (!access || access.auth_access) throw new Error('Learning records must not have access to private authentication data.');
    return {...storage, selfHostedIdentity: true, separatedAuthentication: true};
  });
}
