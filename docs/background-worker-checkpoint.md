# Independent background worker — 15 October 2026

## What is implemented

Orbit now has an ordinary Node worker entry at `worker/main.ts`. It consumes the
existing durable workspace jobs, refreshes configured platform sources, settles
captured timing, runs replay retention/cleanup, generates or repairs editorials,
continues queued coaching, mirrors mapped Sheets and processes enabled reminders.
It does not require a browser, Codex session, Sites service header or an agent to
write individual editorials. Closing a coding tab still stops new editor capture;
already acknowledged submissions/jobs can continue on the backend.

Build with `npm run build:worker`; run the built artifact with `npm run start:worker`.
Pinned esbuild is a build dependency only. The output imports ordinary production
packages. The build rejects legacy runtime/seed and Next/Cloudflare dependencies
before writing the worker artifact. It does not copy `.dev.vars` or load the Sites
secret loader. No extra HTTP server or public worker dispatch endpoint is added.

**17 October update:** the local learning workspace now uses the migrated native
Supabase runtime, and real sign-in/Tracker opening is verified. Worker connection
checks pass. Automatic review initially blocked the mutable live pass; the user
subsequently explicitly approved automatic processing through the configured
unpaid Gemini project. The bounded real pass then completed with a durable
success receipt and preserved attempts/notes/editions. No AI request was due;
fresh generated-output and hosted scheduling acceptance remain. The free Render blueprint and gated GitHub Actions schedule are prepared in
source; neither hosting nor the schedule is active. See
[the current cutover checkpoint](native-cutover-checkpoint.md) and
[free hosting constraints](free-tier-hosting.md).

## Progress, restart and ownership

- Platform results commit after each refresh. Timing/learning queues, each Sheets
  result, AI reservations/results and reminders have saved checkpoints. A later
  failure does not discard earlier observations. Three-way merging preserves
  concurrent user notes and personal editorial editions.
- A provider refresh cannot merge old observations if its account, credentials or
  GitHub repository selection changed while the request was running.
- Native ten-minute leases use the database clock and renew every 30 seconds.
  Renewal cannot revive an expired token. Loss of renewal aborts further work.
  Model/provider requests receive cancellation; Sheets/calendar calls have bounded
  timeouts, and private-storage transport has a 20-second request timeout.
- Background progress and operational receipts lock and validate the live lease
  inside their database transaction. An expired/replaced process cannot publish a
  late result. The lock order is lease, then workspace; no network call occurs
  inside that transaction. The legacy preview also guards background commits with
  its token and uses renewal without changing its storage authority.
- Before inference, the worker durably saves a running job, its retry count,
  two-minute request claim and the request allowance. Interactive coaching uses
  the same reservation principle and rejects late responses after its claim moves.
  An expired interrupted claim can resume; repeated interrupted failures remain
  bounded by the existing five-attempt limit. Stored claims coordinate background
  inference with interactive coaching. Reservations are conservatively retained
  when the external outcome is uncertain; a crash does not erase consumed budget.
- Setup/quota waits remain visible and do not spend failure retries. Daily budgets
  wait for the next India day. Failed processing passes use persisted exponential
  backoff capped at 15 minutes; individual job/provider schedules remain separate.
  One due inference job runs per account per pass, with coaching first.

This is **at-least-once processing**, not exactly-once provider billing. A crash
between receiving an external answer and saving it can require another request.
Fencing prevents the stale process publishing over a replacement; it cannot undo
an external request already received. Sheets uses read/check/write/readback with
idempotent reconciliation, not a cross-service transaction. Push delivery can be
repeated after an uncertain acknowledgement. Orphan uploaded-object collection
and cross-process provider-wide rate coordination remain separate operational work.

## Account scope, configuration and status

The initial worker serves a private pilot. It processes only explicit verified
UUIDs from `ORBIT_WORKER_USER_IDS`, all also present in `ORBIT_ALLOWED_USER_IDS`.
It never scans all users with a privileged role or initializes missing workspaces.
The list is bounded to 100 entries; this is a safety/configuration bound, not a
100-account throughput benchmark. Accounts run serially; larger public operation
will need fair job claiming, capacity/load tests and account lifecycle controls.

Required runtime configuration is in `.env.example`:

- `ORBIT_WORKER_ENABLED=1` is an explicit operator switch. Default is disabled.
  Enable only after migration, owner mapping and recovery acceptance.
- `ORBIT_WORKER_USER_IDS`: accepted pilot UUIDs; no email/profile inference.
- `ORBIT_WORKER_INTERVAL_SECONDS`: 15–300 seconds, default 60. This is the idle
  polling interval, not a real-time or maximum queue-latency guarantee.
- Same restricted `ORBIT_DATABASE_URL`, verified TLS, private bucket/server storage
  key, app origin and preserved credential-encryption key as the native web app.
  Each process has its own bounded pool; budget web and worker connections together.
- User provider credentials and AI consent come from owned records. Shared server
  user tokens are not inherited. Notifications use configured `VAPID_SUBJECT` or
  the independent app origin; no Sites subscription is required.

After real configuration is ready, `npm run start:worker -- --check` validates
configuration, restricted role/schema and private bucket without processing jobs.
`--once` performs one eligible pass for a scheduler; without flags it runs a loop.
SIGINT/SIGTERM stops new work, interrupts supported requests and closes the pool.
A killed process is recovered through durable expiry. Startup failures exit with a
safe message. Tick failures retain receipts/retry state. A single pass exits unsuccessfully
when its tick fails or its configured execution limit is reached. A completed
pass can still report pending/provider-failed jobs; exit status alone is not
sufficient monitoring. `ORBIT_WORKER_ONCE_TIMEOUT_SECONDS` defaults to 120 and is
bounded to 1–180 seconds before abort and graceful cleanup.

Native authenticated `GET /api/jobs?mode=worker` reads only that account's durable
status, last run, next run, retry count and pending count. No receipt returns
`status: not_observed`; this does not assert a worker is configured or healthy.
Operational logs contain event/count summaries, not usernames, code, chat text,
credentials or raw provider errors. Domain jobs retain actionable failure state.
Status is stored in `runtime_values`; the local eight-table schema candidate now
allows `worker-status`. Readiness rejects the earlier constraint without it.
The runtime schema is deployed; see the current cutover checkpoint. Ordinary portable backups omit these
operational receipts; they are not full migration archives.

## Verification

- **314 tests pass**, including actual shared synchronization/coach/reviewer paths
  backed by the local Postgres engine, durable pre-request claims/allowances,
  automatic complete C++ editorial generation, saved edits, quota deferral,
  interrupted recovery, late-result rejection, account-change guards, per-owner
  status, partial progress, heartbeat failure and graceful idle shutdown.
- `node scripts/verify-worker.mjs` launches the **built production worker entry**
  as separate Node processes against a persistent synthetic Postgres-engine store.
  The first process exits during inference after committing the claim. The test
  explicitly advances synthetic lease/claim expiry, then a fresh process resumes,
  saves three complete editorial sections and preserves source/notes/user edition.
  A third process respects saved scheduling and makes zero inference requests. A
  fourth idle process shuts down cleanly on an actual SIGTERM signal.
- That process harness replaces pg/Supabase/provider transports only through
  explicit test preloads. No production module imports the fixtures. No real
  account, provider API, external network, browser or user learning data is used.
- As of 17 October, all 334 regression tests pass, including execution deadlines,
  scheduled failure exit status and free-deployment configuration guards. The
  built-process fixture also verifies deadline cancellation without losing the
  committed claim, allowance, note or personal edition.
- TypeScript, focused lint, whitespace checks, worker build and both website builds
  pass. The native authentication HTTP fixture remains separate from real Auth.
  No UI changes were needed for this checkpoint; visual redesign and interviewer
  mode remain outside scope. Skills were read without modification.

Local PGlite execution is not real TCP/TLS or a concurrent multi-client database.
Live Supabase storage and restricted database checks now pass. Real worker
provider behavior, installed-device capture after migration, hosted restarts and
closed-tabs processing on the migrated account remain unverified. The private-pilot worker is not a public-scale release claim.

## Next release gates

1. Finish the full migration archive/import/reconciliation and rollback rehearsal,
   including verified owner mapping and retained encrypted grants/credentials.
2. Provision/check the restricted schema/private bucket and verified account via
   secure setup. Run real connection/isolation/concurrency/restore acceptance.
3. The local write authority is switched and legacy frozen. Prepare independent
   hosting with free web service and the gated free scheduled runner only.
   No cloud resource, payment or public endpoint was created by this checkpoint.
4. Submit a real problem through the deployed paired extension, close all app/
   coding tabs and Codex, then verify backend completion and visibility on another
   device. Verify failure/restart/quota recovery and real source coverage as well.
5. Complete the remaining learning-quality, integration/device and public-account
   gates in the completion backlog. Interviewer mode remains late work.

References: [Postgres row locks and consistent ordering](https://www.postgresql.org/docs/current/explicit-locking.html),
[esbuild Node build API](https://esbuild.github.io/api/#build),
[Supabase custom transport](https://supabase.com/docs/reference/javascript/initializing),
[Node module test hooks](https://nodejs.org/api/module.html#moduleregisterspecifier-parenturl-options).
The Supabase changelog markdown fetch remained unavailable; current official topic
documentation and installed pinned types were used. No remote schema was changed.
