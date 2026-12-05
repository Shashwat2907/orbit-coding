# Personal Orbit: migration execution plan and SQLite decision

31 October 2026. Planning only. No dependency, schema, active backend, real
account, provider, server or database content is changed by this document.
Hosting selection remains paused. The attached STE skill is applied to make
decisions and acceptance limits explicit; the skills folder is unchanged.

## Recommendation

Finish the existing app-owned PostgreSQL path for the personal release. A
SQLite design is viable for this workload, but its implementation is a separate
port rather than a configuration switch. The recommendation optimizes time to
a verified existing product, not hypothetical scale or sunk implementation cost.

The workload requires one authenticated owner, several browsers/devices, durable
captures, saved code/replay, editable journals/editorials, revision/tasks/resources,
Orby and unattended jobs. The last measured database was about 33 MB; no evidence
shows that data size demands a distributed database. Neither option requires a
separate database machine, and neither by itself supplies online hosting.

| Decision | Finish PostgreSQL | Port to SQLite |
| --- | --- | --- |
| Runtime | One Next/Node web process, one worker, PostgreSQL on the same server | One Next/Node web process, one worker, local SQLite on the same server |
| Database operations | Install/patch one database service and maintain restricted logins/TLS | Maintain a protected file, locking/checkpoints and consistent backups |
| Existing implementation | Reuses native repositories, queries, schema, ownership policies, auth and recovery | Requires a new native driver, schemas, repositories, job claims and recovery tools |
| Concurrent devices | Existing revision/transaction protections still need real acceptance | Application revision protections plus short serialized database writes must be implemented/tested |
| Security boundary | Separate restricted auth/learning roles and forced row ownership | No PostgreSQL role/RLS equivalent; enforce ownership in the server and protect file/OS access |
| Current proof | 558 tests, built auth flows and a restored old archive; no live owned server | Legacy D1/schema code is reference only; no accepted native SQLite runtime |
| Online requirement | Persistent reachable host and off-host backup | Same requirement; copying a database file between devices is not the sync protocol |

No Docker/Kubernetes/Redis/separate auth microservice is required for either
candidate. Keep Next.js/React/TypeScript and the existing UI/domain behavior.
Better Auth runs as a library in Orbit, and Gemini remains an external inference
provider under the existing consent/quota rules. Public signup/email, marketing
redesign and interviewer mode remain deferred.

## PostgreSQL execution sequence

### 1. Establish the exact recoverable baseline

- Inventory the existing archives, the newer saved record snapshot, verified
  object bytes and missing/unverified source keys. Preserve originals read-only.
- The 17 October archive is known to restore but is not the latest complete
  workspace. Keep newer attempts, notes, chats, edits, revision state and deletion
  tombstones from the newer available evidence. Do not choose older records just
  because their archive is complete, or guess that an old source file matches a
  newer key without hash/content-address proof.
- Preserve the original owner UUID and credential encryption key. Distinguish
  domain records, captured source/replay, account sessions and secret material.
- Output a dry-run reconciliation report listing additions, conflicts, missing
  evidence and exact import totals. If newer records cannot be established, report
  that blocker; never silently declare an old backup current or overwrite it.

Done when the proposed import is reviewable, originals remain intact, and each
missing item is explicit. Hosting/card registration is not required for this step.

### 2. Prepare a real independent development database

- Provision a fresh local PostgreSQL installation/database as a development and
  restore rehearsal. This replaces simulated transport in the next acceptance
  check; it does not fulfill the final laptop-independent hosting requirement.
- Make setup repeatable: generate/install the canonical fresh-target schema,
  create separate restricted auth/learning logins, validate verified TLS and
  ownership grants, and write private configuration without printing credentials.
- Existing learning databases must be refused by an initial-install command.
  Do not run historical Supabase auth migrations, elevate the runtime role,
  reactivate a retired writer or provision another BaaS.
- The existing `personal-runtime.mjs` groups web/worker failures. Database setup
  and migrations are operator actions, never implicit side effects of app startup.

Done when the actual Node web/worker can connect using only the intended roles,
data survives a real server restart and misconfigured/elevated access is rejected.

### 3. Create the private account and restore the baseline

- Use the existing private owner setup command. The owner enters a new password
  privately in their terminal; no old provider hash/password is needed. Retain
  the exact UUID so the restore does not reassign progress by matching email.
- Import the reconciled baseline into this fresh target, with transactional
  guarded writes and immutable SHA-256-verified source objects. Re-running an
  identical import must be harmless; interruptions must not silently skip rows.
- Compare record IDs/content, editorial edits, notes, revision lists, tasks,
  timing evidence, replay ordering, object hashes and sealed credentials against
  the reviewed inventory. Show any unavailable historical code in the UI.
- Verify actual owner login, logout and private password recovery, including
  revocation of old sessions. Public registration and mail remain closed.

Done when the imported baseline compares correctly and the owner opens Tracker
through their real new login. Synthetic fixture logins do not count as this gate.

### 4. Verify the complete working loop

Exercise a real capture through the installed extension, then attempts/source,
replay, observed time, automatic processing and an editable saved editorial.
Check manual tracking/tags, personal revision lists, completion and a resumed chat.
Keep current editor snapshots separate from previous submitted code. Do not
invent thinking time from submission timestamps.

Run the worker with browser/Codex closed and verify durable job receipts and
quota/error retry behavior. Run simultaneous browser saves to prove conflict
handling. Check interruption, offline queue/retry and duplicate capture delivery;
acknowledgements must occur only after committed storage. Preserve queue and
device identity through any extension update or deliberate re-pairing.

Done when these actual journeys pass with no silent loss/overwrite and the
remaining deferred coverage (including Codeforces device checks) is recorded.
Two local clients are not proof of hosted cross-device operation.

### 5. Recovery and operating simplicity

Automate a bounded consistent backup of auth, domain records and private objects,
encrypt it, and keep a recoverable copy outside the runtime machine. Keep the
credential encryption key/auth secret protected separately. Restore into another
empty target and compare. Verify process/server restart, startup failure, full
disk/write failure, bounded logs and visible worker/capture health. Measure
resource use and repeated reads before introducing more infrastructure.

Production dependency audit is currently zero; 35 development/legacy findings
remain a separate build-tooling gate. Retained legacy tools must stay isolated;
do not remove working features or mistake a production-only audit for an
all-dependency security certificate.

Done when startup and recovery are repeatable procedures, the worker does not
depend on an open tab, and the owner can see a failure without inspecting code.

### 6. Hosted cutover, only after hosting resumes

Install the accepted stack on one persistent server. Validate its exact HTTPS
origin/certificate, fresh backups and private database before changing clients.
Keep originals untouched, take a final inventory while writes are controlled,
and switch explicitly without simultaneous authoritative writers. Pair the
extension with the new origin while retaining unacknowledged captures.

Verify a new solve on device A and the same updated progress on device B, while
the development laptop is off; then notes/conflict handling, replay, editorials,
revision and unattended processing. Verify offline retry and host reboot.

A rollback plan must account for all writes acknowledged by the new target.
Simply switching a connection string back to an older snapshot can lose them;
stop writes and reconcile/export the new delta before reverting. No automatic
fallback to the retired Supabase service is permitted.

## SQLite alternative: work required before a switch

If the owner explicitly chooses the lighter database operations over the shorter
completion path, keep the same product and API and implement this as one bounded
storage migration. Do not simultaneously replace Next with Express/Fastify,
change Node to Bun or rewrite UI/features.

Proposed stack: supported Node LTS, Next.js/React/TypeScript, a supported pinned
`better-sqlite3` driver, Drizzle's SQLite schema/adapter where useful, Better Auth
inside Orbit and one worker on the same host. Resolve exact versions and bundled
SQLite security fixes before installation; WAL needs a version with the documented
WAL-reset fix. The built-in Node SQLite driver remains a separate option requiring
its own maturity/version/adapter checks, not an assumed free replacement.

1. Add native SQLite connection lifecycle and versioned schema, including auth,
   records, immutable private BLOB objects, replay/activity, jobs, revisions,
   deletion markers and runtime values. The earlier frozen D1 schema does not
   contain all current behavior and must not be activated as the new runtime.
2. Preserve same-UUID private account setup/recovery and session behavior with a
   native SQLite auth adapter. PostgreSQL's role separation and row-level policies
   cannot be copied; explicit verified-owner predicates, API authorization and
   OS/file permissions become the supported security boundary.
3. Port SQL repositories and projected readers: replace JSONB operators,
   PostgreSQL timestamps, bulk recordset imports, role checks and row locks with
   verified SQLite equivalents. Preserve revision-based conflict detection,
   uniqueness, idempotent captures, replay ordering and immutable hash checks.
4. Implement foreign-key enforcement, write-ahead logging, durable commit settings,
   bounded busy handling and short write transactions. Web and worker share the
   database on one host and make atomic job claims. Never hold a write transaction
   during AI/provider/network calls. Use compare-and-swap claim tokens/revisions
   so stale workers cannot overwrite newer work. No Redis replacement is needed.
5. Keep the small private source/replay objects in the database for a consistent
   single-database recovery boundary. If profiling later justifies filesystem
   objects, introduce a manifest-based consistent backup explicitly instead of
   claiming a database-only backup contains those files.
6. Build a dry-run archive-to-SQLite importer with exact counts/hashes and preserve
   missing-data reporting. Restore to a new file; never overwrite source archives
   or point the active app at a partly imported file. Prove restart, concurrent
   saves, queued uploads, job claims and credential recovery with actual SQLite
   connections/processes; PostgreSQL/PGlite fixtures cannot establish those results.
7. Back up via a consistent database backup API, verify integrity/foreign keys,
   encrypt and restore a copy off-host. A casual copy of only the live `.db` file
   may omit uncheckpointed WAL data. The database stays on a local persistent
   server filesystem, outside public assets, not a shared drive/Dropbox/iCloud.
8. Use the same real-workflow, recovery and hosted cutover gates above. Preserve
   the old implementation until the new target passes; never dual-write and hope
   the databases converge. The prepared host templates would need revision too.

This is a feasible lightweight target, not implementation completed or a promise
that hosting becomes free. Choose one path explicitly; avoid developing and
maintaining two production backends for a one-person release.

Primary references checked 31 October 2026:

- [SQLite website suitability](https://www.sqlite.org/whentouse.html)
- [WAL concurrency, host restrictions and reset fix](https://www.sqlite.org/wal.html)
- [Consistent SQLite backup API](https://www.sqlite.org/backup.html)
- [Better Auth SQLite support](https://better-auth.com/docs/adapters/sqlite)
