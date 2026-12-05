# Native storage integration — 15 October 2026

## Implemented journey

The standalone Next build now selects `storage-services-node.ts`. Shared workspace
load/save, revision checks, code reads/snapshots, history pagination and user backup
export/restore use Postgres/private objects through this boundary. Tracker, profile,
problem journal, editor capture/replay/delete/timing, sync leases, job receipts and
speech-model caching also select native services. The legacy
preview selects `storage-services.ts` and keeps D1/R2 as its authority. Selecting
the standalone build does not fall back to legacy storage when configuration is
missing. Nothing was switched or migrated in the running 5173 preview.

`postgres-connection.ts` uses pinned `pg` 8.23.1 with a bounded reusable pool.
Each transaction acquires one client for BEGIN, owner context, every statement,
COMMIT/ROLLBACK and release. Failed rollback discards the client. No failed write
is automatically replayed. SQL serialization codes remain available for optimistic
conflict handling; database errors do not expose SQL, row details or credentials.
Connection, query, statement and idle-transaction timeouts bound failures.

The connection requires the restricted `orbit_app` login (pooler usernames may be
`orbit_app.<project>`), verified TLS and explicit `ORBIT_DATABASE_URL`. It rejects
administrator URLs, URL options that could override TLS, elevated roles/membership
and browser-role membership. It never inherits an implicit PGHOST/PGUSER fallback.
The default limit is five connections **per process**, to be budgeted across web
replicas and the future worker. No production pool was connected this checkpoint.

Code snapshots include a content hash in the key. Saving another version under
the same record ID preserves the old bytes. Missing native code produces an error
instead of an empty code export. A restore keeps current encrypted credentials and
device grants; the portable user backup still intentionally omits those secrets.
Native empty-workspace availability settings can be restored from their own export.

Activity restore checks the exact day/version set and commits it atomically with
the workspace and queued jobs. Postgres capture, expiry compaction and restore
take the same workspace root lock before mutating activity. New capture or a new
activity day after restore preparation rejects that restore without advancing the
workspace revision or inserting jobs. A failed record constraint rolls back both
progress and activity. Every future activity writer must keep this locking rule.

## Operator verification

Runtime secret names are documented in `.env.example`; never enter their values
in chat, source or a public client:

- `ORBIT_DATABASE_URL`: restricted server login, direct or session pooler connection.
- `ORBIT_DATABASE_CA`: optional PEM certificate authority for certificate verification.
- `ORBIT_DATABASE_POOL_SIZE`: bounded integer, default 5, maximum 20 per process.
- `SUPABASE_STORAGE_SECRET_KEY` and `ORBIT_PRIVATE_BUCKET`: server-only private storage.
- Existing public Supabase URL/key, private-pilot UUID allowlist and credential
  encryption key remain separate. Preserve the old encryption key for migration.

`npm run check:storage` is a read-only operator check. Load secrets through the host
environment, or invoke Node with an explicit protected env file. The check inspects
the restricted role, table grants, forced row security, schema permissions and
private-bucket configuration. It does not create schema, accounts, workspaces,
records or objects. It refuses browser table grants, missing CRUD privileges,
table ownership, schema creation, TRUNCATE/REFERENCES/TRIGGER privileges and missing
forced row security. Its result always says `readyForCutover: false`: catalog
checks do not prove policy correctness, identity mapping, migration or recovery.

The local unconfigured check fails clearly without printing secrets or attempting
a connection. Database and storage secrets are absent from this checkout's local
runtime configuration. Provision the restricted role/schema/private bucket through
the reviewed migration workflow before a real acceptance run; do not substitute
the administrator connection to bypass these checks.

## Verification boundaries

Local tests execute the actual shared store, backup and history route modules with
Postgres services. PGlite executes the real role-check, transaction and ownership
queries as a restricted role. They cover save/reopen, two-owner isolation, cursor
ties, immutable source versions, missing-code errors, stale saves, backup/restore,
retained private grants and activity races. Connection fixtures additionally test
network/BEGIN/rollback failures and error redaction. Catalog tests deliberately add
browser/TRUNCATE grants and disable forced row security, then confirm rejection.

PGlite is not a live TCP/TLS server. Real pool concurrency, TLS certificates,
Supabase Storage SDK requests and actual account acceptance remain unverified.
The local Docker daemon is unavailable, so no container-backed network test is
claimed. The new paths need the real restricted connection before that gate closes.

Verification completed: all **300 tests**, TypeScript, focused lint on new adapters
and changed routes, diff whitespace
checks and both production builds pass. The rebuilt native HTTP authentication
fixture also passes sign-in, refresh, sign-out, origin/redirect guards and rejection
of forged Sites identity/service headers. It uses a local fake provider; no real
account or remote learning-data migration is claimed.

## Learning and replay routes

The tracker preserves platform, revision, difficulty, company and activity filters.
Recent submissions resolve to the correct problem journal using the existing
provider identity/conflict rules. The journal preserves notes, user editorial
edits, compared code, findings, linked chats and analysis-job state. Profile keeps
combined/platform totals and daily activity without double-counting captured and
provider totals. Each native read uses one owner-scoped, consistent transaction.
These paths use a Postgres engine in tests and actual shared route controllers;
no live provider response or installed extension is inferred from those tests.

Replay retains period selection, including older periods outside the recent list,
paging beyond 500 events and the selected submission cutoff. Episode IDs cannot
mix devices or problems. Deletion commits the history removal and queues private
file cleanup durably; failed cleanup returns a visible pending error and retries
on later delete/retention runs. Tombstones prevent late extension resend from
restoring deleted recordings, including deletion racing an upload. Optional recent
activity correction shares the root lock. Default deletion retains daily totals.
Expiry keeps the existing 90-day replay policy. Orphan uploads from unrelated
failed transactions still need a separate collection process.

The private schema candidate now contains eight owned tables: workspaces, records,
editor events, editing activity, sync leases, replay deletions, deleted episodes
and runtime values. Runtime values store speech-model cache and per-owner sync/
reminder receipts. Deletion queues/tombstones and runtime status are operational
state, not included in ordinary portable user exports. Native jobs do not accept
the legacy service header or run the personal public-profile probe.

## Account and source isolation

Platform requests use the current workspace's LeetCode/Codeforces/GitHub handles.
Missing handles produce an explicit disconnected state without network calls.
A handle change cannot silently combine a different account with existing history.
The connection window accepts a username with one Save & verify action, validates
URLs/empty input and preserves stored keys. Profile links use validated workspace
handles. Checked at desktop, tablet and phone widths without saving account changes.
Repository selection is restricted to the connected GitHub account.

Native credentials start with shared model preference and Google OAuth application
configuration only. Personal Gemini/GitHub/Google/Codeforces/iCloud keys must come
from that owner's sealed values. Legacy environment token defaults stay confined
to the legacy preview. Server-only legacy user tokens therefore need explicit
secure transfer or reauthorization during migration; they are not automatically
shared across independent accounts.

Native Sheets writes require a validated mapping in the owner's Sheets connection.
No personal sheet IDs, original rows or seed defaults are used. Missing mappings
wait in needs_setup without exhausting retries or contacting Google. Mapped writes
retain read-before-write conflict checks and readback baselines. Mapping migration
and user setup remain work; this is the existing sheet layout contract, not a
universal spreadsheet importer. No real source sheet was read or written here.

The standalone app built successfully from a separate source copy excluding the
private seed, all local secret files, local data and prior build/runtime outputs.
Installed dependencies were reused via a symlink: this proves seed-free source
build isolation, not a fresh dependency installation or a deployment. The running
preview's seed and files were never moved. Legacy builds continue to use their
original seed and Sheets mapping. Skill files remained unchanged.

## Remaining release gates

Live restricted Postgres/TLS and private bucket acceptance, real Supabase account
mapping, a write-frozen source archive, complete record/object copy and comparison,
and rollback including post-cutover writes are still required. Do not enable a
second writer or replace the everyday preview before those pass. The read-only
source-file audit verified 1,020 references at its recorded revision; it is not a
frozen migration archive.

Full-state mutations and tracker/journal aggregation remain scaling limits;
bounded history is available but this is not a three-year load benchmark. Academic
and timezone defaults still need per-account product setup. The independent worker now implements
renewal, fenced writes, durable request reservations and restart recovery locally;
see [the worker checkpoint](background-worker-checkpoint.md). Real migration and
deployed acceptance remain. Interviewer mode stays deferred.

References: [node-postgres transactions](https://node-postgres.com/features/transactions),
[TLS configuration](https://node-postgres.com/features/ssl),
[Supabase connection modes](https://supabase.com/docs/guides/database/connecting-to-postgres).
The Supabase changelog markdown fetch remains unavailable; current official topic
documentation and installed driver types were checked. Skills were not modified.

### Connection-field verification

Better UI: retained the current input edges, existing dialog/mobile slide, 44px
field and standard action styles; no decorative motion or palette changes. Desktop
1440×900, tablet 768×1024 and phone 390×844 show no dialog/page horizontal overflow.
Invalid URLs and empty usernames disable save; a valid draft enables it; dismiss
does not save. Screenshots: `outputs/account-setup/handle-{desktop,tablet,phone}.png`.
No real account handle/key was submitted. New route tests cover saving the owner
handle, refresh context, retained sealed keys, public redaction and rejection of
foreign repositories. No actionable UI-polish findings in the inspected field;
Approve this scoped control only. Native authenticated DB-backed browser acceptance
is not verified. Whole-codebase lint is not clean: the old provider/Sheets modules
have the same 18 explicit-any findings as HEAD; no blanket lint approval is claimed.
