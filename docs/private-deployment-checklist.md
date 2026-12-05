# Private deployment checklist — updated 4 November 2026

Deploy the personal SLC before editorial polish, interviewer mode, public signup
or another landing-page pass. The [product map](product-map.md) is authoritative.

## Prepared

- Existing own-auth account and learning data restored on Neon PostgreSQL.
- Private database objects, restricted learning/auth roles, encrypted credentials
  and stable owner UUID. No second migration or recreated account is needed.
- Signed local Zen v0.8.22; core capture/replay/worker tests.
- Backup coverage/failure protection, incremental reads and durable usage counters.
- Web/worker build separation, source-only archive with hashes and secret scans.
- Candidate Render/Vercel configurations now explicitly select own auth and
  PostgreSQL objects, close public signup/email/OAuth and enable the usage guard.
  They contain no Supabase or Google Sheets secrets/settings.
- Dormant GitHub worker workflow uses the same database/object/usage settings.
  Its source is not an enabled scheduler: both repository gates default to off.

## Current acceptance state

- Web/API is live at `https://orbit-coding.vercel.app` on the verified free Vercel
  Hobby project, using the existing Neon database, own account and private keys.
- The native daily scheduler is active. Its first observed daily-window pass
  completed on 3 November at 08:27 IST with localhost stopped; nine jobs remained.
- Source upload/secret checks, staged and final-domain access checks pass.
- Fresh available-data recovery and a local database restart are verified in the
  [3 November recovery check](recovery-checkpoint-2026-11-03.md). Missing historical
  files and usage reconciliation remain explicit limits. A separate encrypted
  account backup and combined local restore/restart are now verified in the
  [account recovery checkpoint](account-recovery-checkpoint-2026-11-03.md).
- Owner update on 4 November: two genuine solves captured and records visible
  on iPhone, with noticeable delay. The signed XPI has been supplied/verified.
  Still open: publish its feed, diagnose capture and Orby latency, audit detailed
  timing/replay and daily controls, observe usage, and finish the independent
  recovery copy. Follow the [current delivery order](next-steps-2026-11-04.md).

A [portable encrypted package](portable-recovery-checkpoint-2026-11-04.md) now
combines the verified account/progress snapshot. Unpacking and a subsequent local
restore/restart pass; off-machine copy/readback and independent key storage remain
unverified pending the owner's destination selection.

## Release procedure and verification boundaries

1. **Choose an eligible free host.** Vercel Hobby is verified and the private
   `orbit-personal` project is created; see the [current release checkpoint](vercel-private-checkpoint-2026-11-01.md).
   Verify current account eligibility and limits,
   memory/runtime compatibility, sleep/wake, logs and deployment privacy. No card
   signup workaround, paid worker/disk or trial-to-paid assumption. No platform is
   selected by merely retaining two candidate configuration files.
2. **Choose a measured scheduler.** Check runtime minutes, cold reads, API quotas
   and queue throughput together. A new worker process still needs an initial
   history read. The existing two-hour candidate cadence must not be enabled just
   because the source exists; verify the account's shared free allowance first.
   A sleeping web service alone does not provide closed-browser processing.
3. **Review the concrete deployment.** Final app origin, build/start commands,
   private access, worker schedule, secret names and rollback must be explicit.
   Create no public source repository or public workspace data. Preserve the
   existing database/account/key; do not copy local `.env` files into an archive.
4. **Set server-only values privately.** Exact HTTPS `ORBIT_APP_ORIGIN`, existing
   owner UUID, restricted `ORBIT_DATABASE_URL` and separate `ORBIT_AUTH_DATABASE_URL`,
   explicit managed hostname, preserved `CREDENTIAL_KEY`, separate existing auth
   secret, verified TLS settings. An empty owner list denies access. Never
   regenerate the encryption key during a hosted rebuild.
5. **Install required schemas once.** The current database already has the usage
   table and own-auth/learning/object schemas. A fresh target needs verified schema
   provisioning/restore before startup. Never replay initial bootstrap over the
   owner's populated database. Keep backups and rollback sources private.
6. **Build for the hosted origin.** Regenerate Chrome/Firefox packages with exact
   host permissions. Arrange Mozilla signing for the hosted Zen build and a stable
   signed update path. Keep extension identity, local queues and device revocation.
   The reserved hostname is `orbit-coding.vercel.app`. The hosted v0.8.24
   package is Mozilla-approved and installed by the owner. Its signed file was supplied on 4 November and verified against the submitted
   build. The download/feed are staged locally; publishing is next. The owner
   confirms two captured solves and iPhone visibility, with sync latency open.
7. **Verify the private preview.** Own login, denied anonymous/foreign reads,
   Tracker/source/journal, one saved edit, resource/list/task actions and safe
   rollback. Confirm no old provider/seed/cookie fallback or secrets in assets/logs.
8. **Verify installed-device delivery.** One genuine new solve through capture,
   timing and replay; close Orbit tabs and confirm a due background job; view
   the result on another device while the Mac's local server is off. Do not
   manufacture a solve or claim this from the build tests.
9. **Switch the daily-use URL.** Only after acceptance, preserve local/archive
   recovery, monitor usage and errors, and stop unnecessary local writers.

## Explicit limits

- Usage counters estimate owned learning-database JSON results. They exclude auth,
  protocol and accounting overhead and all earlier unmeasured usage. Compare the
  provider's own figures and leave recovery/cold-start headroom.
- At 90% of the app budget, optional analysis/enrichment/reminders wait; essential
  captures and interactive actions can still consume allowance. Unknown accounting
  pauses optional work. This is not a provider-wide billing cap.
- Historical missing files remain missing. Website exports exclude full replay
  and account secrets; they are not complete disaster-recovery images. Restoring
  an older database can also restore older usage totals: reconcile with provider
  consumption before resuming optional work.
- Public onboarding, email delivery, public abuse protection and multi-user/project
  quota enforcement are later work. This release is closed to one owner.
- The free Vercel web deployment and private production settings are active.
  Acceptance work is tracked separately in the linked checkpoint; no paid plan,
  source repository has been enabled. The daily native schedule is active and recorded in
  [the hosted-processing checkpoint](hosted-processing-checkpoint-2026-11-02.md).
