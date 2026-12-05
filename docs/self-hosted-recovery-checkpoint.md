# Standalone database and workspace recovery — 28 October 2026

This checkpoint prepares the Supabase-free database/files path and tests recovery
locally. Oracle remains deferred. No current account, environment file, extension,
learning record, bucket, hosted schema or billing setting was changed.

## Implemented

- `prepare-self-hosted-schema.mjs` generates an operator-reviewed bootstrap for a
  **fresh dedicated PostgreSQL target**. It composes the existing canonical
  workspace schema and our own auth schema. Only the reviewed ownership reference
  and hosted browser-role revocations are transformed; template drift fails closed.
- Workspace ownership references `orbit_auth.users(id)`, keeping the original UUID.
  The standalone database needs no Supabase `auth.users`, `anon` or `authenticated`
  compatibility objects. All eight runtime tables keep forced row security.
- Auth and learning roles have separate schema privileges, no automatic logins or
  passwords and no elevated role flags. Runtime roles cannot create tables. The
  learning role cannot read credential/session tables; the auth role cannot read
  private learning tables. Existing namespaces/role names abort the bootstrap
  transaction rather than reusing or replacing an existing installation.
- Runtime connection checks support catalogs without hosted browser roles and
  still reject membership when those roles exist. Readiness also checks PUBLIC
  grants directly, so removing hosted roles cannot hide an accidental exposure.
- Standalone readiness verifies the exact owner foreign key and separation from
  auth data. The worker's preflight and storage-check command select that stricter
  check when `ORBIT_AUTH_PROVIDER=self-hosted`.
- `rehearse-self-hosted-restore.mjs` imports a verified native archive into private
  persistent PGlite/files, checks hashes and encryption-key availability, restarts
  the database, verifies a synthetic auth session and every restored row/file, then
  creates another fully validated workspace recovery archive. It refuses reuse of
  an existing output target. External HTTP is disabled by its CLI.
- `audit-self-hosted-recovery.mjs` makes **one read-only, repeatable-read snapshot**
  of the current allowed account and compares referenced files with explicitly
  selected, validated local archives. It saves a private snapshot and inventory,
  not a misleading complete-archive manifest. Unknown current code hashes and
  missing files remain explicit. It makes no Auth, Storage, mail or AI HTTP calls.

## Actual private evidence

The complete local source archive created **17 October 2026, 04:16:24 UTC** restored
successfully with the original owner UUID, original decryptable sealed credentials,
all **2,827 records**, **1,307 replay events** and **1,371 private files**. File bytes
and rows matched after an actual disk/database restart. A newly exported recovery
archive also validated. The disposable replacement Auth account is synthetic;
this does not verify the real account's identity or password.

Evidence remains private under `work/self-hosted-recovery/real-archive-restore/`.
That directory contains private learning data and must never enter source control,
static serving, a release package or a public preview.

The fresh current-source export contains **3,009 records**, **3,058 replay events**
and **3,154 referenced files**. Its private snapshot and inventory are saved under
`work/self-hosted-recovery/current-source-inventory/` with owner-only permissions.

| Current-file coverage from the validated local archives | Count |
| --- | ---: |
| Available bytes match the current recorded hash | 1,307 |
| Available older bytes, but current source has no recorded hash | 64 |
| Referenced keys absent from those archives | 1,783 |
| Available candidates with a conflicting current recorded hash | 0 |

A single direct authenticated download of a newer referenced file returned
**HTTP 402 / StorageApiError**. The earlier error is therefore not limited to
bucket-management checks. No retry sweep, upload, deletion or paid upgrade was
attempted. Missing from the local archives does not establish deletion from the
remote bucket; it establishes an incomplete current recovery copy.

**The current workspace is not ready for cutover.** Its metadata is saved locally,
but the old complete archive cannot substitute for newer code/replay bytes.
Keep the current database/bucket and all existing archives intact until source
access returns or another verified source of those exact bytes is recovered.

## Verification and limits

**525 automated tests pass**, including six new standalone schema/recovery cases.
The production web build, worker build/restart harness, TypeScript and focused
lint pass. New tests execute SQL role/grant/foreign-key checks, PUBLIC exposure,
template/existing-install refusal, same-UUID restore, real file persistence,
credential preservation, wrong-key rejection and incomplete-inventory handling.
The actual private archive restore and read-only current-source inventory also
ran successfully. Logs and the generated SQL are in `work/self-hosted-recovery/`.

This is a PGlite/files rehearsal, not a deployed PostgreSQL/TLS acceptance test or
complete backup of a production authentication system. A future operating server
needs whole-database/auth backup, separately protected signing/encryption secrets,
retention, a restore drill and cutover/write-pause controls. No real owner was
reprovisioned; real identity proof must precede assigning replacement credentials.
The auth checkpoint's public signup/recovery/OAuth and release dependency security
updates remain pending. No UI redesign or new BaaS was introduced.

## Operator entry points

Generate SQL without connecting to a server:

```sh
node --experimental-strip-types scripts/prepare-self-hosted-schema.mjs /absolute/new-private-bootstrap.sql
```

Rehearse an already complete native archive locally (load the **original**
`CREDENTIAL_KEY` privately through the environment):

```sh
node --experimental-strip-types scripts/rehearse-self-hosted-restore.mjs /absolute/private-archive /absolute/new-private-rehearsal
```

The generated bootstrap must be reviewed and applied to an empty future target by
its operator, never the current database. Runtime credentials/TLS configuration
are separate steps. Rehearsal receipts deliberately keep `realIdentityVerified`,
`currentLiveSourceVerified`, `writerActivated` and `readyForCutover` false.

The read-only STE and Postgres security skills informed this checkpoint. Relevant
primary references: [PostgreSQL row security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html),
[roles](https://www.postgresql.org/docs/current/sql-createrole.html), and
[Supabase private downloads](https://supabase.com/docs/reference/javascript/storage-from-download).
The current Supabase changelog was checked; the upcoming TLS cipher deprecation
does not change the observed HTTP 402 result or justify weakening verified TLS.

Later checkpoint on 28 October: [self-hosted email signup/recovery](self-hosted-public-auth-checkpoint.md)
now passes local app, SQL/mail-worker and loopback SMTP checks. Real sender and
inbox acceptance remain pending. This does not resolve the current-file recovery
blocker or activate a cutover.
