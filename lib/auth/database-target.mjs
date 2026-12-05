/** Explicit managed-Postgres approval does not revive a retired hosted Auth API. */
export function checkPrivateDatabaseTarget(url, env) {
 if (/(?:^|\.)supabase\.(?:co|com|net)$/.test(url.hostname))throw new Error('The former managed-backend database target is retired.');
 const approved=(env.ORBIT_MANAGED_DATABASE_HOST||'').trim();
 if (approved && (approved!==url.hostname || !/^[a-z0-9.-]+$/.test(approved)))throw new Error('Use the explicitly approved managed database host.');
 if (/(?:^|\.)neon\.tech$/.test(url.hostname) && approved!==url.hostname)throw new Error('Managed database targets are retired unless this specific host is explicitly approved.');
}
