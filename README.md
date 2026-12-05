# Orbit — personal release

Orbit is a private coding and learning workspace: capture attempts, inspect code
and replay, track observed problem activity, save notes and chats, and plan revision.
The current priority is dependable daily use by one owner on the existing private
web release at [orbit-coding.vercel.app](https://orbit-coding.vercel.app). The [December release review](docs/orbit-review-2026-12-05.md) records the deployed baseline. The [DSA companion product specification and phased checklist](docs/product-map.md) govern future work.

## Current system

- Next.js/React website and Orbit-owned Node backend/password sessions.
- Existing Neon PostgreSQL for learning records, own-auth records and private
  source/replay objects, with separate restricted database roles.
- Firefox/Zen companion v0.8.24 is Mozilla-approved for the hosted address;
  the supplied signed download and update feed are now published and verified
  on the live domain.
  A separate Chromium package remains available.
- Mac Safari development app: [installation and signing limits](docs/safari-mac-install.md).
  Build with `npm run build:safari`; actual Safari capture/voice acceptance is pending.
- Durable queued background work with bounded retries, AI allowances and preserved
  user-written editorial edits. The owner's configured unpaid Gemini project
  generates analyses/editorials automatically; polishing is deferred.
- Aggregate database-result accounting, early warnings and optional-work backoff.
  This is an app estimate, not the provider's billing meter.

The owner has confirmed sign-in, restored Tracker data and Zen pairing. The owner reports two real solves captured everything and the same data is
visible on iPhone. Capture-to-website delay remains open; field-level timing
and replay correctness have not been independently audited. The web app is hosted on Vercel Hobby. The native daily scheduler completed its
first observed platform-window pass on 3 November at 08:27 IST. Local processes
remain stopped; see the [hosted checkpoint](docs/hosted-processing-checkpoint-2026-11-02.md).

Supabase/Sites/D1/R2/Oracle material in older checkpoints is historical recovery
context. It is not the active configuration. Google Sheets updates are removed;
imported progress and provenance remain. Do not restart a retired writer or
recreate the existing account/database to deploy the app.

## Run the existing personal workspace locally

Use Node 22.13 or newer. Dependencies are locked in `package-lock.json`.
The existing `.env.personal.local` is private and must never be committed or copied
into a source archive. Keep the existing owner UUID, account and encryption key.

```sh
npm run build
npm run build:worker
npm run start:daily
```

This starts the website at http://localhost:5173 and its single-owner worker.
Stop the foreground supervisor with Ctrl+C. Both services stop together if either
exits. No progress is erased by stopping them; live sync waits until the backend
returns. The extension retains unacknowledged captures in that browser installation.
Do not reinstall/reset it to clear an error or discard queued recordings.

For a completely new installation, `personal.env.example` documents the settings;
provision schemas and restricted roles first. `setup:owner` is for creating the
initial private account, not a step to repeat for the existing owner. Enter any
password only in the local terminal/form. Never put passwords or API keys in chat.

## Transfer safeguards and recovery

[Usage checkpoint](docs/usage-budget-checkpoint-2026-11-01.md): install
`lib/server/postgres-transfer-usage.sql` before enabling accounting on a new target.
It is already installed on the existing database. The initial app budget is 1 GB
per UTC calendar month, warning at 70% and pausing optional processing at 90%.
These are conservative application settings, not a statement of provider quotas.

Profile → Background processing shows the estimate, its limits and saved queue
status. Counters persist independently of workspace edits and duplicate retries.
They start at activation; earlier provider usage is not reconstructed. Auth,
protocol and accounting overhead are excluded. Small batches can be lost if a
process ends before flushing. Compare with the provider's own usage before relying
on free-plan headroom. Essential capture/interactive work remains available and
can still consume allowance after optional work pauses.

[Backup checkpoint](docs/slc-backup-checkpoint-2026-11-01.md): website exports include
progress and available submitted/chat/development source files, list missing ones,
and exclude credentials and full replay. Restore refuses a missing source reference
unless the identical reference already belongs to that record in this workspace.
Some historical source/replay files remain unavailable; they have not been recreated.
An [encrypted private account backup](docs/account-recovery-checkpoint-2026-11-03.md)
now preserves the existing identity and password hash separately. A combined local
account/progress restore and restart is verified. Independent off-machine copies,
protected original keys and a real production disaster restore remain acceptance
work. Keep original recovery sources until recovery and rollback are complete.

## Private hosted release

The existing private Vercel Hobby project serves the web UI and backend together.
The native daily fallback runs in the UTC 02:00–03:00 window (07:30–08:30 IST),
with at most one due AI job per pass. Browser capture requests also trigger bounded
processing. This is not a continuous worker or precise reminder scheduler.
The dormant GitHub/Render alternatives are not active services.

The [private deployment checklist](docs/private-deployment-checklist.md) separates
completed hosting checks from signed-extension and real-device acceptance. Keep
the same account, restricted database roles and encryption key. Do not restart a
second worker merely because historical local instructions are available.

```sh
npm run package:release
```

This prepares a hash-inventoried source archive under ignored `work/release`,
excluding private state, local configuration, certificates and generated bundles.
Hosted extension builds require the exact HTTPS app origin. The approved signed Zen XPI is now provided and staged with its update feed;
publishing and a later actual automatic version upgrade remain to verify.

A fresh [backup/restart rehearsal](docs/recovery-checkpoint-2026-11-03.md) verified
3,313 records and 2,432 available files. Historical missing files, the auth
directory is now covered by the separate encrypted owner backup; missing files,
off-machine copies and usage-ledger reconciliation remain explicit limits.

A [portable encrypted recovery package](docs/portable-recovery-checkpoint-2026-11-04.md)
now combines the verified account/progress backup and available source/replay files.
Packing, unpacking and a restore/restart from the extracted package are verified.
The prepared package represents the 3 November snapshot. Off-machine copying and
separate original-key/owner-ID protection still need an independent destination.

## Validation

```sh
node --experimental-strip-types --test tests/*.test.*
npx tsc --noEmit
npm run build
npm run build:worker
```

Tests include the native PostgreSQL engine, owner isolation, concurrent edits,
leases, capture, replay/timing, backups, quotas, usage counters and paused jobs.
Synthetic tests/builds do not establish physical microphone quality, a real new
solve, cross-device hosted delivery, provider billing totals or public deployment.
