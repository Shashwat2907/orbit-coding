# Independent storage checkpoint — 15 October 2026

**16 October follow-up:** real sign-in, restricted verified-TLS Postgres access,
private runtime tables and a private bucket now pass live checks. Learning data
is still on D1/R2. See [live Supabase setup](live-supabase-checkpoint.md); statements
below about unapplied cloud schema describe the earlier checkpoint.

Follow-up: the full private archive, local source-data import/reconciliation and
native recovery-after-new-writes transport are now implemented. See
[migration rehearsal](migration-rehearsal-checkpoint.md) for the current 323-test
evidence and actual source archive. Earlier counts below describe their original
checkpoint. No remote schema or runtime cutover has occurred.

## Implemented

`lib/server/postgres-repository.ts` implements initialization, revision checks,
consistent reads, optimistic commits and bounded history reads against a
transactional Postgres connection. The repository preserves all 15 domain
collections, unknown JSON fields, edited editorials, chat titles and sealed
credential/device metadata. Changed rows get new versions; unchanged records
keep theirs. Progress and queued jobs commit or roll back together. Duplicate
submission identities and multiple active timers fail the whole transaction.

`lib/server/postgres-workspace.sql` is a **local schema candidate**, exercised in
PGlite, not an applied migration. It uses a private schema, ownership foreign keys,
indexes and forced row-level security. Browser roles have no table/schema access.
A future restricted server connection must set the verified owner transactionally;
editable metadata and request-body owner IDs are never sufficient. No database
login/password, cloud schema or account was changed. The Supabase CLI is not
installed here; generate/review the actual migration through its migration workflow
before applying this candidate remotely.

The existing public evidence schema is still separate and empty. This candidate
preserves the working domain model during cutover; it does not activate a second
writer or dual-write into those public evidence tables. Decide and test the final
evidence projection before enabling runtime writes.

## Source inventory

`scripts/audit-migration-source.mjs <source.sqlite> <new-report.json>` opens SQLite
read-only and reads a consistent transaction. It reports row counts and hashes,
credential/device counts and object-reference counts, without exporting record
contents, account identifiers, code, conversations or secrets. Unknown tables,
orphaned rows and foreign-owner object references prevent a passing source check.
Reports are created exclusively with owner-only permissions; no existing file is
overwritten. The report is not a backup or a cutover authorization.

The actual local preview audit found one workspace, revision 4012:

| Records | Count |
| --- | ---: |
| Tasks | 739 |
| Problems | 248 |
| Learning checks | 23 |
| Attempts | 104 |
| Chats (messages) | 109 |
| Jobs | 53 |
| Editor events | 965 |
| Editing activity days | 6 |
| Referenced objects | 1,020 |

Source ownership/table checks passed. A subsequent read-only local object audit
verified all **1,020 referenced objects**, with zero missing, oversized or
replay-hash-mismatched files. Submitted-code hashes were computed for later target
comparison; they do not have a separate historical checksum to compare against.
Target-owner mapping and target copies are **not verified**. The private reports
are under ignored `work/`. The ordinary user
backup intentionally removes credentials, device pairing and replay events; it
cannot serve as the full migration archive. Provider totals are not equivalent
to captured attempt rows, so these counts are not a full-history coverage claim.

## Verification and remaining work

All 274 tests passed, including ten additional object/replay tests. TypeScript,
focused lint, both native and legacy production builds, and diff whitespace checks
passed. No UI or live runtime behavior was
changed by this storage preparation, so no cosmetic review cycle was required.

Tests exercise the actual Postgres engine locally (PGlite): every collection and
unknown fields round-trip; stale writes fail; constraint failures roll back root,
deletions and jobs; browser access is denied; cross-owner writes fail through RLS;
timestamp ties/time-zone offsets paginate correctly; timers remain unique. The
SQLite test verifies that auditing neither mutates the source nor emits private
contents, and detects unknown tables, foreign object references and orphaned rows.

This is prepared storage, **not runtime cutover**. Remaining steps:

1. Connect a restricted production Postgres pool, with same-connection transactions
   and real concurrent-client tests. The prepared repository has no production
   secret yet. Shared native storage paths are now connected at build time, but the
   everyday preview still uses D1; see [native integration](native-storage-integration.md).
2. Runtime storage ports are now implemented and locally verified, including
   journal/profile/tracker, replay-period listing, submission cutoffs, deletion
   cleanup, timing, leases and runtime cache/status. Verify these same journeys
   with real isolated accounts and production connections before cutover.
3. Export the complete source under paused writes, explicitly map the verified old
   owner to a verified Supabase identity, transfer/check every object and retain
   encrypted credentials with the correct encryption key. Compare record/object
   hashes and preserve IDs, versions and unknown fields; do not reinitialize data.
4. Native personal provider defaults and seed dependencies are now isolated; a
   seed-free source-copy build passed using reused dependencies. Explicitly
   migrate/authorize each owner Sheets mapping, and verify real
   provider connections. Legacy environment-only user keys need secure transfer
   or reauthorization rather than a shared native fallback.
5. Expand bounded reads beyond the connected history route and reduce full-history
   aggregation/mutations for interactive requests. Current domain writes remain transitional;
   this local test is not a three-year production scaling benchmark.
6. Validate the migration, single write authority and rollback including new writes.
   The independent worker is implemented locally; verify capture-to-editorial with all
   browser/Codex sessions closed.

Reference: [Supabase ownership policies and grants](https://supabase.com/docs/guides/database/postgres/row-level-security).
The changelog markdown endpoint was unavailable to the browser fetcher; current
official documentation and installed package types were used. Skills were read,
not modified. No visual-polish work was added to this checkpoint.

## Private objects and replay checkpoint

`private-objects.ts` implements private-bucket verification, exact owner-prefix
checks, immutable uploads, read-back SHA-256 verification and replay-only deletion.
The service secret remains server-side. Copying a migration manifest validates
every destination before uploading, verifies source bytes and verifies copied
bytes. Retries accept identical objects and reject conflicting content. Supplying
an owner mapping is not proof of ownership: the migration caller must verify both
identities first. No cloud bucket was created and no remote files were transferred.
The Supabase adapter was tested with an SDK fixture; live storage remains untested.

`postgres-replay.ts` handles duplicate/out-of-order editor captures, immutable
event contents, overlapping daily activity intervals, scoped replay pagination,
90-day expiration and token-checked lease release. Tests use a real local Postgres
engine. Missing or damaged replay objects produce an error instead of silently
returning an incomplete recording. Expiration retains historical daily seconds
while removing old detailed intervals. Existing Kolkata day boundaries are
preserved during migration; per-user time-zone conversion remains separate work.

Storage calls run outside database transactions. Failed uploads never create a
saved event, but failed database commits can leave unreferenced objects; orphan
cleanup is still required. The independent worker now adds lease renewal and transactionally fenced writes;
see its checkpoint for durable reservations, restart tests and live acceptance limits.
The current full-workspace repository still needs bounded route reads before a
large-history scaling claim is appropriate.

`scripts/audit-migration-objects.mjs` reads local Miniflare objects with remote
bindings disabled. Its owner-only report includes private object paths and hashes,
never file contents. This live-source audit is not a frozen migration archive,
backup, owner mapping, target verification or permission to cut over. The shared
editor-event validator was extracted without changing the legacy capture logic;
the legacy timing tests continue to pass.

## Route and account integration follow-up — 15 October

All 300 tests pass after the native learning/replay/status ports and account-default
isolation. Both production builds, TypeScript, focused lint and the local native
auth HTTP fixture pass. [Native integration](native-storage-integration.md) records
the eight-table candidate, deletion/tombstone behavior, seed-free build proof and
remaining live acceptance gates. No cloud schema, source data, deployment or
write authority was changed.
