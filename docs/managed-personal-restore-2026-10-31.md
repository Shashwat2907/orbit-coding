# Personal managed-Postgres recovery — 31 October 2026

## Owner browser acceptance

The owner confirmed **Tracker opens with the existing data in Arc** using the
new Orbit account. The subsequent read-only check at **10:19 UTC / 15:49 IST**
observed one active SQL-backed session created at 10:18 UTC. No credential or
session token was read/copied. This completes actual owner sign-in and basic
authenticated Tracker acceptance for the migration; no repeat sign-in is needed.

At that check, the workspace had **185 attempts**, **3,444 replay metadata events**
and revision **18114**. The worker's completed receipt remained recorded, another
sync held its normal reservation, and pending jobs had decreased from 62 to 55.
This establishes live queued delivery and processing activity, not a fresh solve
or completion of all jobs. Historical missing-file references remain tracked.

The database/own-auth migration and local running-app checkpoint are accepted.
Remaining acceptance covers activation of the mirrored v0.8.18 browser code,
a fresh normal capture/solve, representative daily transfer and idle sleep/wake,
and the original-file recovery gaps. Public web deployment is still separate.
The older pending-sign-in statements below describe their earlier checkpoints.

## Actual target restored and runtime started

The owner completed private account creation. The real target verified exactly
one approved UUID and its credential account, then restored **3,224 records**,
**3,166 replay metadata events** and **1,463 available private files**. Canonical
record equality and file hashes pass. The original UUID/encryption key remain;
no original database/bucket content or older archive was altered.

A new protected backup was read from the actual Neon target, compared with the
preserved source, restored into disposable local PostgreSQL-compatible storage,
closed, reopened and verified. All available bytes and records survive restart.
Its manifest explicitly retains **1,846 unavailable references**; it is not a
complete file backup and does not include the authentication directory. Actual
password hashes/sessions were not copied into the rehearsal. Private login can
be reprovisioned under the preserved UUID using the operator recovery procedure.

Real target readers pass Tracker (292 problems, 178 attempts, 739 tasks at the
restore baseline), profile, an associated journal, an available submitted source
hash and one complete available replay episode. These reads did not modify the
restored revision. The web app now runs on `http://localhost:5173` using the
private Neon profile; sign-in and Auth health return 200, private workspace and
processing APIs reject unauthenticated requests with 401.

The installed extension subsequently delivered real queued captures without
re-pairing: the latest aggregate check shows **185 attempts and 3,312 replay
metadata events**, revision 18086. These are queued historical deliveries, not
proof of a newly solved problem, live microphone, or a fresh live editing session.
At that earlier check no browser session had been observed. The owner browser
acceptance recorded above subsequently resolved that gate.

The single-owner worker passed real schema/permission preflight. Initial bounded
checks deferred to the extension's active reservation. The persistent worker then
recorded **one completed pass, zero failed passes**, at 10:09 UTC (15:39 IST), with
its next check around 10:29 UTC (15:59 IST). The processing receipt is `recent`.
This proves the worker journey, not completion of every job; 62 jobs remained
pending in that snapshot and can need source files, setup, quotas or later retry.

The protected `.env.personal.local` now enables the worker at 1,200 seconds.
The web and worker are running as detached local processes; no boot/login service
or public web deployment was installed. Runtime logs/PID files remain under
`work/online-restore-2026-10-31/`. Subsequent normal starts can use
`npm run start:personal` after the currently running copies are stopped.

### Final quota-related corrections and acceptance limits

- Hidden Orbit tabs no longer perform the 30-second workspace refresh. Existing
  active-page refresh, focus refresh and explicit mutations remain available.
- Worker retry receipts do not promise a retry sooner than the configured long
  interval, and the status view recognizes intervals through 3,600 seconds.
- The extension's empty one-minute relay alarm no longer always calls server
  sync. Idle server checks are at most once per 20 minutes, persistent across
  browser-worker restarts; acknowledged submissions request prompt processing.
  Actual queued uploads retain their one-minute retry and immediate delivery.
  Expired/unpaired empty clients do not contact the server to re-pair silently.
- Tested extension **v0.8.18** is packaged and mirrored to the owner's existing
  `~/Downloads/orbit-extension`, preserving installed storage and pairing. The
  development marker reloads only when coding tabs, popup and in-flight work are
  idle/closed. This is a file-update verification, not proof the running browser
  has activated it. Old loaded code can still issue one-minute sync requests until
  reload. No new permissions or hosted destination were added.

**576 tests pass**, no skipped tests. Web/worker builds, TypeScript, focused lint,
script UTF-8/syntax validation and whitespace checks pass. Provider project usage
metadata still reports zeros despite known restore traffic, so it is not treated
as current metered usage. A representative daily transfer and auto-sleep/wake
check remains required after the installed browser activates v0.8.18. No paid
plan, resource, email or public signup was enabled.

Outstanding: activated extension version and fresh capture acceptance,
continued original-file recovery, daily resource
observations, and a separately approved frontend/backend web deployment. All
historical statements below describe earlier checkpoints and are superseded by
this section where they differ.

**Later owner confirmation:** proceed with Neon, keeping records, private files
and Orbit-owned authentication data in the same database. The website/backend
remain application code; no additional hosted Auth or storage product is required.
The owner reported that private setup failed after entering its prompts. The
old CLI hid the cause behind one generic message, so the exact original input or
database error cannot be reconstructed and is not claimed diagnosed. Read-only
checks show valid target configuration/permissions and no partially created user.

The CLI now reports safe failure stages, explains invalid input and retries it,
keeps passwords hidden, and releases the database session while the owner types.
It reconnects and rechecks the restricted role before the write. This avoids
holding an idle connection across a long prompt without weakening provisioning.
The actual interactive command passed against the disposable hosted account:
short-password rejection/retry, hidden corrected entry and atomic password reset.
No real owner's credential was created or changed in that test. **571 tests**,
web/worker builds, TypeScript and focused lint pass. The actual owner retry,
workspace import, real sign-in and installed-extension acceptance remain pending.

This supersedes the self-hosted-database-only assumption. The owner accepts a
managed database and authorized restoring daily use after the egress repair.
Orbit continues to own the backend, password authentication, sessions, access
control, private-file adapter and job implementation. No managed Auth, Data API,
provider object store, hosted AI gateway or public signup was enabled.

## Selected database and cost boundary

The connected Neon organization reports **Free**. A separate `orbit-personal`
project was created in Singapore, PostgreSQL 17, using database `orbit`, with
compute bounded to **0.25 CU**. The existing campus application is untouched.
The project has `main` and a separate `restore-check` rehearsal branch.

Neon's [current pricing](https://neon.com/pricing), checked today, provides 1 GB
database storage, 100 CU-hours and 5 GB public transfer per project per month.
No card, upgrade or paid resource was used. Its [idle-sleep documentation](https://neon.com/docs/introduction/scale-to-zero)
describes the fixed Free-plan five-minute setting. API timeout `0` means the
provider default, not disabled sleep. The completed rehearsal compute was
explicitly suspended and subsequently observed idle; this does not prove an
unattended auto-suspend/wake cycle for the final application.

Background polling every minute would prevent idle sleep and exceed 100 CU-hours
at continuous minimum compute over a whole month. The personal profile therefore
uses a **20-minute background interval**, one learning connection per process,
and closed public flows. The launcher and worker reject faster intervals for an
explicit managed profile. Foreground interactions and the existing visible-page
sync journey remain available; unattended background work can wait up to the
configured interval. Actual monthly usage remains to be observed, not guaranteed.

No frontend/backend web host or deployment was selected by this database step.
The prepared local application still requires the owner's computer to run until
the separate web deployment checkpoint is completed.

## Current-data recovery

A read-only, point-in-time export at revision **18044** preserves:

| Record kind | Count |
| --- | ---: |
| Attempts | 178 |
| Problems | 292 |
| Chats/messages | 133 |
| Tasks | 739 |
| Learning checks | 23 |
| Insights | 68 |
| Jobs | 137 |
| Sessions | 2 |
| Connections | 6 |
| Proposals | 3 |
| Search entries | 1,443 |
| Audit entries | 200 |
| **Total records** | **3,224** |

It also preserves **3,166 replay event metadata rows**, 13 activity days,
deletion markers and runtime metadata. Original UUID and credential encryption
key are retained. The source database, bucket and older archives were not changed.

Of **3,309 referenced private files**, **1,463 files / 715,845 bytes** were recovered
from current database objects and hash-matched local archives. **1,846 files remain
unavailable**: 1,751 replay files and 95 code-file references. Sixty-one attempt
records point to unavailable submitted code; the additional code references can
occur in other saved contexts. The original private bucket returned **HTTP 402**.
No billing restriction was bypassed and no old bytes were substituted without
hash proof. Missing file references remain in the records and explicit manifest.

The protected local bundle is `work/online-restore-2026-10-31/source/`. It is an
explicitly incomplete file recovery, **not a complete backup**. Its snapshot,
manifest, files and connection files are ignored by Git; private artifacts use
mode 0600 and private directories mode 0700.

## Implemented changes

- Explicit managed-host approval shared by private owner setup and personal
  startup. Only the exact configured hostname is accepted for the new managed
  path; the retired Supabase target remains refused. Own authentication,
  restricted roles, verified TLS and closed signup remain required.
- `importRecoveryBundle` and `verifyRecoveryBundle` preserve every record and
  reference while requiring an exhaustive, disjoint list of unavailable files.
  Normal archive import/verification still rejects incomplete manifests.
- The first real hosted restore exposed database-file foreign-key ordering:
  private objects require the parent workspace. The importer now respects this
  dependency instead of disabling constraints. It validates all available source
  bytes before writing, publishes an exact paused metadata snapshot, then copies
  and verifies files. A failed file copy returns no success receipt and can retry
  against only an identical snapshot. Existing data cannot be overwritten.
- Bounded Postgres file batches avoid thousands of individual remote round trips.
  Batches validate owner, key, size, type and unique identities, retain immutable
  insert semantics, and verify actual SHA-256/byte lengths inside PostgreSQL.
  A conflicting file rolls back its entire batch. Other file adapters retain
  their existing per-object path.

## Hosted verification completed

The separate rehearsal branch uses a disposable synthetic identity, not the
owner's password. It passed:

1. Restricted auth/learning role checks, verified TLS, forced owner isolation and
   ownership through Orbit's own user directory.
2. Real Better Auth password creation/sign-in, wrong-password rejection, SQL
   session lookup, sign-out and session revocation.
3. Restoration of all **3,224 actual saved records** and **1,463 available files**,
   while reporting all missing files. Full canonical snapshot equality and
   content digests pass after closing and recreating the database connection.
4. Preservation of records, edits, sealed settings, activity/deletion metadata
   and source snapshot. Temporary source-host leases are not resumed.

The actual `main` branch has its reviewed schemas and separate restricted logins
installed, but **no owner account or learning workspace has been imported yet**.
`.env.personal.local` is prepared privately with the original UUID/key, exact
managed host and `ORBIT_WORKER_ENABLED=0`. Original `.env.local` remains unchanged.
Administrative connection details remain only in protected operator files.

Local checks: **567 tests pass**, no skipped tests; production Next and worker
builds, TypeScript, focused lint and whitespace checks pass. Built-worker fixtures
still verify interruption/resume, durable AI claims, no duplicate inference,
shutdown and deadline handling without real inference. Skills used: attached STE,
Neon PostgreSQL/branch guidance and Supabase read-only recovery guidance. The
user's skills folder was not changed.

## Required handoff and remaining acceptance

The owner must choose a new password privately in their own Terminal:

```sh
cd "/Users/shashwat/Documents/Codex/Progress-tracker project"
npm run setup:owner
```

This writes only the one explicit UUID in the new own-auth directory; it does
not copy an old Supabase password/hash or infer ownership from a matching email.
Keep the web/worker stopped until restoration, to prevent blank initialization.

After the owner confirms account creation:

1. Run the protected `work/online-restore-2026-10-31/restore-target.mjs` with the
   required database network access. It verifies the exact sole owner and source
   digests, restores records/available files, and records gaps in a receipt.
2. Reconnect and verify the actual target; verify its recoverable backup and
   missing-file manifest before starting the runtime. Preserve the original
   cloud source and all local archives for later file backfill.
3. Start the application using the prepared own-auth profile; verify the real
   owner can sign in, sees current Tracker/journals/chats, and signs out safely.
4. Enable bounded processing only after that acceptance, then check installed
   extension capture/new solve, replay/timing, editorial jobs and traffic. New
   source files must work independently of the blocked old bucket.
5. Verify daily transfer and actual idle sleep/wake under representative use.
   The egress fix and a hosted recovery rehearsal do not prove the entire live
   workload's monthly resource use or device synchronization.

The actual owner credential, real-device capture and web deployment are not
claimed complete. Original-bucket recovery remains blocked by its allowance.
No ongoing traffic generator or external monitoring automation was created.
