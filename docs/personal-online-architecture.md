# Architecture decision: personal Orbit with online syncing

**Implementation — 31 October:** [managed personal recovery](managed-personal-restore-2026-10-31.md)
prepares a separate Free-plan Neon PostgreSQL project while retaining Orbit-owned
backend/auth and the existing private SQL object adapter. Hosted rehearsal passes;
actual account/import and real-device acceptance remain. This supersedes the
earlier same-server database placement requirement, not the one-owner scope.

**Latest clarification — 31 October:** a managed database is now acceptable to
the owner; retaining Orbit-owned backend and authentication does not require
operating the database server ourselves. No provider or deployment has been
selected. First finish the [209 GB egress investigation](egress-investigation-2026-10-31.md)
and verify the repaired query patterns. The earlier self-hosted-database-only
assumption below is superseded, not the rejection of the cloud auth migration.

**Execution plan — 31 October:** [migration sequence and SQLite comparison](migration-execution-plan-2026-10-31.md).
The recommendation is to finish the existing own-PostgreSQL path; the separate
native SQLite port is fully scoped as an alternative and has not been selected
or implemented. Hosting remains paused. Planning did not change data or runtime.

**Current decision — 31 October:** the owner rejected the proposed Supabase login
migration and all BaaS plans. Use [Orbit-owned authentication](owned-auth-checkpoint-2026-10-31.md):
one independently hosted Node application, owned PostgreSQL, private database
objects and one worker. The old local writer is stopped, cloud data preserved,
and independent connections are unconfigured until an owned target is available.
No migration was approved/applied to the cloud auth directory. Online multi-device
use remains required; local fixtures do not fulfill it.

**Earlier 31 October refinement (superseded hosting assumption):** actual file catalog size is about 1.5 MB. The
[personal repair checkpoint](personal-release-checkpoint-2026-10-31.md) stores new
private evidence in the existing PostgreSQL database, removing a separate object
service/persistent-web-disk requirement for this small workload. The earlier disk
target below is historical. Supabase still hosts the database; exhausted egress
also blocks its Auth API. The prepared independent login needs explicit approval
and has not been activated. Hosted device-independent use remains required.

29 October 2026. Planning checkpoint only: no provider, database, account, service,
runtime configuration or installed extension has been changed.

## Decision

Build and verify one **hosted application** for one owner using multiple devices.
Keep the existing Next.js/React website and backend, standard PostgreSQL, private
files on persistent server disk, Better Auth password login and one Node worker.
Put these on one small hosted server. Phones, laptops and browser extensions
connect to the server through HTTPS; the owner's computer does not host the
authoritative data and does not have to remain on.

This is the most efficient completion path for the existing code: one deployment,
one database, existing transactions/job leases, and no storage-engine rewrite.
It is not a claim that PostgreSQL uses fewer resources than SQLite, or that the
target has already passed a memory benchmark. Hosting eligibility remains open.

## Actual needs

| Need | Required behavior | Smallest component that meets it |
| --- | --- | --- |
| One person, several devices | Same progress, journals, chats, lists and settings everywhere | One server-owned workspace and authenticated HTTPS API |
| Browser capture | Accept new attempts/events once, retain offline captures until acknowledged | Existing extension queue plus server-side deduplication/transactions |
| Replay and observed timing | Preserve source snapshots, replay events and timing evidence without extra surveillance | Private disk objects plus indexed SQL metadata and existing consent controls |
| Learning workflows | Tracker, insights, editable C++ editorials, revision, roadmap, resources, profile and development history | Existing domain/backend code and durable records |
| Automatic work with tabs closed | Sync providers and process due editorials without a browser or Codex | One durable-job worker on the hosted server |
| Orby text/voice | Use current problem/code, keep input modes distinct, end turns and speak replies | Existing browser audio UI and backend calls to the configured AI provider |
| Privacy and access | Devices authenticate; API keys/source files remain private; pairing can be revoked | One password account, HttpOnly sessions, scoped extension tokens and encrypted credentials |
| Recovery | Survive restart/redeploy and restore progress plus credentials | Persistent disk, consistent database/files backup, separately protected keys and off-server copy |
| Cost | No paid enablement, no trial-to-paid reliance, no replacement BaaS | Explicit eligible host/free quotas; stop/defer work at limits |

One owner is not the same as one simultaneous request: the extension, website,
voice request and worker can overlap. Transaction safety, job leases and conflict
handling therefore remain necessary. Public signup, marketing work, distributed
scaling and a new native mobile app are not prerequisites for personal release.

## Shape of the system

```mermaid
flowchart TD
  B[Website on laptop or phone] -->|HTTPS and login session| P[HTTPS reverse proxy]
  E[Paired browser extensions] -->|HTTPS and scoped device token| P
  subgraph Host[One hosted server with persistent disk]
    P --> W[Next.js website and API]
    W --> D[(One PostgreSQL database)]
    W --> F[Private source and replay files]
    J[One background worker] --> D
    J --> F
  end
  W --> A[Configured AI / speech provider]
  J --> A
  J --> S[LeetCode / Codeforces / connected providers]
  D -.-> R[Consistent encrypted recovery archive]
  F -.-> R
  R --> O[Private copy outside the server]
```

Use the same origin for the website and its API. Keep PostgreSQL and file paths
off the public network. A reverse proxy terminates HTTPS and forwards to a local
Node port. Use an operating-system service manager for restart-on-failure,
bounded logs and start-at-boot. The current personal launcher groups web/worker
failure; it does not install a service manager or make a host persistent.

Keep the worker separate from request handling so a long provider call does not
hold a browser request open. Reuse SQL jobs and their existing leases/retries;
do not add Redis, Kafka, a distributed workflow platform or another queue service.
No local model/GPU is needed: inference remains at the existing provider under
the owner's explicit consent and free quota. Free AI access does not guarantee
continuous model availability or instant speech.

## SQLite decision

SQLite is technically suitable for a personal web backend. Several remote
devices can use it safely through one application server. WAL permits readers
alongside a writer, while writes take turns. The database must stay on local
server disk, not a shared network drive or a file synced between devices.
See [SQLite use cases](https://www.sqlite.org/whentouse.html) and
[WAL concurrency](https://www.sqlite.org/wal.html).

| Candidate | Benefit | Work/risk in this repository | Decision |
| --- | --- | --- | --- |
| Existing Node + PostgreSQL + private disk on one host | Reuses working SQL, auth adapter, ownership boundaries, job claims and restore tooling | Provision/maintain one small database service and disk; measure actual footprint | Recommended now |
| Node + SQLite + private disk on one host | Removes the separate database service; a smaller operational footprint is plausible | Port PostgreSQL-specific SQL, identity/schema privileges, job leases, concurrent writes, readers and restore tooling; reverify everything | Feasible later only if measurements justify the change |
| Edge/serverless + managed database/files | Avoids running a VM and can have usable free allowances | Reintroduces provider-specific persistent storage, runtime limits and worker/auth compatibility work | Contingency requiring explicit acceptance; not silently selected |

An existing legacy D1 adapter is not proof of a safe SQLite production migration.
Do not reactivate the frozen legacy writer, run PGlite fixtures as production or
copy an existing SQL snapshot into SQLite and call the migration complete.

## Sync contract

1. Each captured event has a stable identity. The extension retains it until the
   server acknowledges a committed write. Duplicate delivery is harmless. If
   offline, show queued state; do not claim synchronization succeeded.
2. The server owns ordering/revisions. Two devices cannot silently replace each
   other's notes or editorial edits. Reuse current guarded writes and merges;
   protect drafts and surface a real conflict when it cannot be merged safely.
3. A visible website checks lightweight revision state, then refreshes needed
   data when it changes. Reuse existing conditional reads/coalescing. Background
   or hidden tabs back off; manual refresh remains. WebSockets are not necessary
   for this workload unless measurements show a concrete user benefit.
4. Saving an accepted submission does not wait for AI. Queue the editorial,
   show pending/running/retry/completed state and persist generated results. Keep
   the owner's edits and separate observed facts from inferred analysis.
5. The hosted worker runs without website tabs. Initially keep the existing
   60-second processing cadence, one due inference job per pass, bounded provider
   refresh/backoff and durable quota receipts. Improve responsiveness with a
   durable wake-up hint only after measuring; do not create an in-memory-only job.
6. Distinguish current editor content from an older submitted snapshot on every
   device. Keep timing observational: focus/editing evidence is not exact human
   thinking time. Verify overlapping-device timing instead of summing blindly.

## Efficiency work before adding infrastructure

Confirmed from source: browser refreshes already use conditional responses and
coalescing; unchanged-record writes are skipped; dedicated journal/profile readers
exist. Preserve these optimizations. However, `PostgresWorkspaceRepository.load`
still reconstructs the full owner workspace for generic paths, and the sync pass
can load/clone/compare that state repeatedly. Timing pulses are generated every
five seconds in the extension; generation cadence does not by itself establish
the count of network uploads or SQL writes.

Measure before attributing the exhausted Supabase allowance to a particular
resource. The observed HTTP 402 is a recovery-access failure, not a complete
provider usage breakdown. We have not established the exact contribution from
storage size, transfer, repeated reads, query CPU or background frequency.

Implementation order for efficiency:

- Record request counts/bytes, SQL query counts/time/rows, idle-versus-active worker
  work, private-file bytes and CPU/resident memory for web/worker/database. Keep
  labels aggregate: no source, prompts, emails, passwords or tokens in logs.
- Measure sign-in, visible dashboard, tracker pagination, journal, replay, an
  accepted capture and a background editorial. Include two active devices.
- Reduce repeated full-workspace reads in measured hot paths; use projected
  queries/pagination and revision-keyed cache only where invalidation is safe.
- Batch capture transport and changed records without losing event chronology,
  timing evidence, submit markers or durable acknowledgements. Inspect existing
  batching first. Retain immutable source blobs and existing replay expiry rules.
- Do not reread full source/replay/audio for a tracker list. Load a selected
  attempt/replay on demand. Keep voice audio transient according to current
  privacy behavior; do not add recordings merely for diagnostics.
- Give interactive chat priority over background AI; keep independent quotas,
  cancellation, provider backoff and a visible retry state.

These are measured optimization tasks, not claims that each is already complete.
The smallest database is not sufficient if the application keeps transferring
or rebuilding unnecessary state. Do not change retention or delete real history
to meet a quota without the owner's explicit choice.

## Hosting feasibility — official sources checked 29 October 2026

| Option | Relevant current limit | Fit under current constraints |
| --- | --- | --- |
| Render Free | Sleeps after 15 idle minutes; filesystem changes disappear on restart/spin-down; persistent disks require paid compute; free PostgreSQL expires after 30 days | Not a durable self-contained home for SQLite/Postgres and private replay files |
| Vercel Functions | No persistent writable local filesystem for a live SQLite database | Could host the app only with external persistence; not the one-host owned-storage target |
| Oracle Always Free | Eligible compute/disk can host this stack; idle instances may be reclaimed | Conditional future option; signup is deferred because the owner has no card |
| Cloudflare Workers + D1 | Free Workers have 10 ms CPU per HTTP/cron invocation; D1 Free has 500 MB per database and a 2 MB row/blob limit | A different managed-storage/runtime design; full auth/worker/object compatibility must pass before recommending it |

Sources: [Render Free](https://render.com/docs/free),
[Render disks](https://render.com/docs/disks),
[Vercel SQLite guidance](https://vercel.com/kb/guide/is-sqlite-supported-in-vercel),
[Oracle Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm),
[Workers limits](https://developers.cloudflare.com/workers/platform/limits/),
[D1 limits](https://developers.cloudflare.com/d1/platform/limits/).
Network waiting is excluded from Workers CPU time; the limit is not a 10 ms AI
response deadline. R2 has a checkout/subscription and usage-billing model despite
included free usage; do not treat it as a proven card-free, hard-zero-cost solution
([R2 setup](https://developers.cloudflare.com/r2/get-started/)).

Among these checked options, there is currently no verified eligible hosted
target meeting every requirement: no card, no cost, persistent owned storage,
no replacement managed backend and unattended background work. This is a hosting
constraint, not something SQLite alone fixes. Do not claim that all free hosting
is impossible, or promise indefinite free availability. Architecture can be ready
while account/host eligibility remains unresolved. Do not spin up paid resources,
use artificial keepalives or resume Oracle verification now.

## Delivery gates

1. **Complete recovery and security.** Preserve the original owner UUID/key and
   source. Current local archives lack 1,783 referenced keys and source download
   is blocked by HTTP 402. Do not substitute old source for missing current bytes.
   Patch the known dependency advisories before exposing the app.
2. **Baseline and optimize.** Run the representative journeys above; record the
   actual memory/CPU/disk/transfer baseline before assigning a VM size or promising
   low resource use. Separate provider latency from backend delay.
3. **Finish private-account operations.** Verify real owner provisioning/sign-in,
   session/device revocation and an offline administrative password-reset path
   without public signup or an email service. Preserve encryption credentials.
4. **Migration rehearsal.** Restore current complete database plus files on a
   disposable target, then verify restart, original credentials and rollback.
   Include auth tables and private keys in the recovery design, not only records.
5. **Host acceptance, when eligible.** Verify persistent disk across actual
   restart/redeploy, HTTPS, process restart-on-failure, private grants, bounded
   logs, hard free limits and an encrypted backup copy outside the host. One
   server is a single failure point; same-disk backups alone do not solve it.
6. **Two-device acceptance.** Capture a real solve on device A, see it on B, edit
   notes from both, handle a real conflict, replay, check observed timing, save an
   editorial, schedule/complete revision and reopen it on the other device. Verify
   queued uploads after a network outage and unattended jobs with browsers closed.
   Test voice and Codeforces separately; untested coverage remains explicit.

Proposed acceptance targets (not existing benchmark results): normal warm metadata
requests at or below one-second p95 on the selected host; changed progress visible
on an active second device within 15 seconds of commit; background processing due
within roughly one existing 60-second cycle when no job/quota is blocking; zero
lost acknowledged captures in interruption/retry tests. AI generation, provider
refresh cadence, network outages and host availability have their own limits.
Review targets after baseline rather than passing a test by changing its wording.

Public onboarding/email launch, broad scaling, landing redesign and interviewer
mode remain later work. This decision does not remove their implementations or
declare them completed. The previous local-only suggestion is superseded.
