# Private migration rehearsal — 15 October 2026

**16 October follow-up:** real sign-in, restricted verified-TLS Postgres access,
private runtime tables and a private bucket now pass live checks. Learning data
is still on D1/R2. See [live Supabase setup](live-supabase-checkpoint.md); statements
below about unapplied cloud schema describe the earlier checkpoint.

## Outcome

The complete persisted learning workspace now has a private archive, an explicit
owner-mapped importer, read-only reconciliation, and a recovery export for the
independent backend. The actual local archive passed import and identical-retry
checks in a disposable PGlite database with network requests disabled. The working
preview remains on D1/R2. No remote schema, bucket, Auth account, deployment or
runtime write authority was changed.

This checkpoint uses the Supabase and STE skills. The attached skills folder was
read without changes. There is no visual redesign or additional Orby mode here.

## Actual source evidence

The final archive captured source revision **4204**. This is a point-in-time
snapshot, not a claim about the preview's latest revision after archiving.

| Archived data | Count |
| --- | ---: |
| All domain records, across 15 collection kinds | 2,793 |
| Tasks | 739 |
| Problems | 248 |
| Learning checks | 23 |
| Captured submission attempts | 104 |
| Chat messages | 109 |
| Jobs | 53 |
| Replay events | 966 |
| Editing activity days | 6 |
| Referenced private object keys | 1,021 |
| Referenced object bytes | 475,099 |

The archive and report live in ignored `work/`, with directory mode 0700 and file
mode 0600. No code, conversations, owner IDs, device IDs, object paths or secrets
are printed by the command summaries. The archive contains private code/chats and
already-sealed credentials; it is **not an encrypted archive**. Keep it private.
Checksums detect corruption and changes; they are not signatures or proof that an
archive came from a trusted operator.

Final local artifacts:

- `work/private-migration-archive-2026-10-15-final/`
- `work/migration-rehearsal-final-2026-10-15.json`
- `work/migration-credential-verification.log`

Every referenced file was read, checked against the replay checksum where one
exists, copied, reread and hashed. The complete source evidence was compared again
before and after the second file pass. The first live-source attempt stopped when
the source changed; bounded batches of eight reads allowed a later stable export.
Failed or superseded intermediate artifacts are not accepted as the final backup.

The disposable destination preserved every compared record field, JSON value,
position, row version, history timestamp, root revision, replay event/provenance,
activity version and object byte. Sealed credentials and paired-device metadata
were retained without printing them. The one stored credential successfully
decrypted with the original local server key; no plaintext was returned or saved.
This does not prove that the key is configured on a future host, or that an API
provider currently accepts that credential.

Provider totals and captured attempt rows measure different things. These archive
counts do not claim complete historical submission coverage or reconstruct past
solve time.

## Transport and preservation rules

- `scripts/migration-d1.mjs` reads one owned SQLite transaction without application
  load/save, seeding, company enrichment or derived-data regeneration. It refuses
  unknown tables/columns, orphaned children, unsupported layouts and implicit
  selection when several source owners exist. The current command supports the
  single-owner local preview; a multi-owner operator must supply explicit scope
  through the module rather than guessing an account.
- `lib/server/migration-snapshot.ts` defines the versioned transport, validates
  owned references and unique records/events/days, and normalizes timestamps while
  preserving Postgres microseconds. Unknown domain JSON fields and user edits stay
  intact. Only recognized object-reference fields are remapped; notes, code,
  ordinary strings and URLs are not rewritten.
- `scripts/migration-archive.mjs` creates a new private directory exclusively. A
  completed manifest requires verified files and stable source evidence during
  the read. Readers reject missing/corrupt/extra object files, symlinks, permissive
  permissions, incomplete manifests, foreign references and unsupported formats.
  Failed runs require a new output directory; they never overwrite an old archive.
- `lib/server/postgres-migration.ts` works under the target owner's restricted
  transaction context. It requires an empty owner or an exactly identical retry.
  Newer progress, unexpected private tables/columns and a target lease block
  import. It validates the complete source manifest/bytes before uploading, then
  copies objects immutably before atomically inserting metadata and records. A
  failed SQL import leaves no partial owner. Identical copied files can be reused
  on retry; conflicting bytes are never overwritten.
- Postgres export includes all eight private tables, including runtime values,
  replay deletion queues and deleted-episode tombstones. Replay captures now save
  problem URL/provider columns, so these legacy fields survive migration and new
  recovery archives. The candidate schema and readiness check require them.
- Coordination leases and the legacy write token remain in the source archive
  for inspection. Active leases are not resumed on another host. The importer
  leaves record IDs, device IDs, episodes and saved job/request states intact;
  the worker's existing expiration/recovery rules still apply.
- Archive recovery does not decrypt/reseal credentials, create Auth identities,
  assign spreadsheet permissions or refresh extension grants. Those require the
  original encryption key and verified account/origin setup.

The archive covers all persisted owned domain records, replay/activity rows and
**referenced learning objects**. It does not clone orphaned uploads, Miniflare
system tables, browser cookies, environment-only tokens, global runtime receipts,
ephemeral provider caches or the source code/legacy seed. Legacy spreadsheet
mapping currently supplied by code still needs explicit owner-specific migration.
These exclusions are not learning-record deletions or permission to remove files.

## Commands

Run from the project root with the local source paths already established:

```sh
node --experimental-strip-types --import ./scripts/sites-env.mjs \
  scripts/archive-local-workspace.mjs \
  <local-source.sqlite> <local-wrangler-config> <local-state-v3> \
  <new-private-archive-directory>

node --experimental-strip-types scripts/rehearse-migration.mjs \
  <private-archive-directory> <new-private-report.json>

node --env-file=<private-server-environment-file> --experimental-strip-types \
  scripts/verify-migration-credentials.mjs <private-archive-directory>
```

The local object reader needs a loopback socket for Miniflare. It uses local
bindings with remote bindings disabled and does not call provider APIs. Rehearsal
uses a fabricated Auth table/owner in a disposable engine, not real Supabase Auth.

After a future native cutover, a server operator can export one explicitly allowed
private account without uploading or changing records:

```sh
node --env-file=<private-server-environment-file> --experimental-strip-types \
  scripts/archive-independent-workspace.mjs \
  <explicit-allowed-auth-uuid> <new-private-archive-directory>
```

The native command requires the restricted connection, private bucket and existing
`ORBIT_ALLOWED_USER_IDS` configuration. It was exercised through the underlying
real engine/storage modules locally; a live hosted export remains unverified.
There is deliberately no browser import endpoint or automatic startup migration.
The import module is prepared for a reviewed operator invocation after identity,
connection and write-pause acceptance; it cannot infer verified account identity.

## Recovery after new writes

The test journey migrates an old workspace, adds a new accepted attempt/source
file, a chat, notes, a personal editorial edition and new replay/activity, then
adds deletion tombstones/cleanup/status data. It exports that changed native
workspace and restores it into a fresh isolated destination. All normalized rows,
versions, timestamp precision and referenced file bytes match. Corrupting one
restored file makes reconciliation fail.

This proves the prepared **native backup/restore transport** can preserve work
added after a move. It is not an operational rollback drill against hosted
services, point-in-time recovery between backups, or reverse migration into D1.
Restoring the old pre-cutover archive after new work would lose that new work.
Keep both archives and obtain a current complete native archive before recovery.
Do not silently reactivate the old writer or dual-write between stores.

## Validation and remaining gates

All **323 tests** pass. Nine new migration tests cover all collections, exact retry,
source immutability, changed live activity/code, interrupted copy, atomic rollback,
corruption/missing files, modes/symlinks, schema drift, existing progress, separate
owners, credential-key checks and recovery after new work. TypeScript, focused
lint, native/legacy builds, worker build and the worker restart process harness
also pass. See ignored `work/migration-*.log` for local verification outputs.
No visual changes were made, so no cosmetic review cycle is required.

Before a real move:

1. Verify the restricted Postgres connection, TLS, actual private bucket behavior
   and two independent client connections. PGlite is not TCP/TLS acceptance.
2. Verify the old owner's identity and the target Supabase Auth UUID. A UUID map,
   copied metadata, fixture Auth row or successful file copy is not identity proof.
   The target must remain empty until import; do not initialize it through the app
   and then overwrite that new workspace.
3. Generate/review the actual migration using Supabase CLI and run the advisors.
   `postgres-workspace.sql` is still a candidate, including the two replay
   provenance columns. Nothing has been applied to the remote project.
4. Configure the original encryption key securely, transfer/re-authorize any
   environment-only personal tokens and map Sheets explicitly. Re-pair the
   extension to the independent origin and verify its real capture journey.
5. Establish a verified pause of **all** old writers for the final archive/import.
   Source stability during one read is not a maintenance/write fence; later
   changes can still occur. No production write-pause control has been shipped.
6. Reconcile actual target records and files, exercise the learning journeys and
   hosted recovery after new work, then enable exactly one writer and the worker.
7. Deploy the private pilot on the independent host with backups/monitoring. Check
   real closed-tabs processing, provider quotas/quality and device behavior.

Reference: [Supabase backup/restore guidance](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore).
The changelog markdown fetch remained unavailable; current official backup docs
were checked. Existing private storage and restricted-role APIs were reused.
