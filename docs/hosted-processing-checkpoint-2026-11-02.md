# Hosted personal processing — 2 November 2026

## Scope and state

Keep the existing Vercel Hobby project, Neon workspace, own login, owner UUID,
encryption key and private records. No database migration, new login, paid service,
public signup or local daemon is part of this change. Automatic editorial
generation remains enabled; editorial polish stays deferred.

The daily scheduler and compact device-sync check are live at
`https://orbit-coding.vercel.app`. The tested staged production artifact
`dpl_2aadJczaj7r7n7axxe4k1j4Sv5Xu` was promoted without rebuilding. The signed
Zen release is approved on Mozilla but has not yet been copied to Orbit's stable
download path: its supplied URL returns 404 outside the owner's session. The
owner can save the approved XPI using the link's **Save Link As…** menu. No browser
profile, cookie, private signing credential or Codex-browser login is required.

## Independent processing

- Native Vercel cron: `GET /api/internal/process`, `0 2 * * *` (UTC). Hobby's
  daily window is normally 07:30–08:30 India time. This is a daily fallback,
  not a continuously running or minute-precise reminder service.
- A new random server-only `CRON_SECRET` was uploaded privately to the existing
  production project. Missing/wrong authorization fails before database access.
- Only the configured private owner is eligible. Public signup must stay closed;
  no account discovery or caller-selected owner is accepted.
- One existing worker pass per due window, up to one AI job per pass. Existing
  consent, daily allowances, idempotent claims, lease fencing, retention, retry
  and usage backoff remain in force. A queue can take several passes to drain.
- Work is bounded to 150 seconds inside a 170-second controller, below the
  configured 240-second function duration. Failed/aborted passes retain jobs.
- The next receipt uses tomorrow's nominal UTC window rather than completion
  plus 24 hours, so scheduler jitter cannot skip alternate days. The UI reports
  the daily cadence and allows its one-hour window before calling it late.

## Cold-server transfer prevention

One actual cold workspace load returned 4,454,052 owned JSON bytes. Loading it
once per day would be about 138 MB over 31 days before other traffic/overhead;
loading it for every idle 20-minute extension check could exceed 9 GB per month.

Device sync now checks compact revision, consent/allowance, runnable job kinds,
last successful checkpoint and editing-activity version totals before loading
history. Unchanged requests with no eligible AI job skip the full pass; a daily
fallback, changed data or due eligible AI work still proceeds. Late editor events
are detected even when they do not change the workspace revision. Checkpoint
writes are fenced by the same synchronization lease.

The real SQL regression fixture returned **13,740 bytes over 60 cold idle
checks**, without returning conversation text, source or job payload. A separate
integration check throws if an idle sync attempts a history load and confirms
that no provider or AI request runs. This is an automated fixture measurement,
not the provider's monthly bill. Compact checks still consume requests/compute;
active work, authentication, protocol overhead, backups and earlier usage need
headroom. The app's usage backoff is not a provider-wide hard cap.

## Signed Zen delivery

- Stable add-on ID remains `orbit-companion@orbit.local`; v0.8.24 contains the
  canonical hosted permission and HTTPS `update_url`.
- Update feed: `/extension-updates/firefox.json`. It remains empty until the
  approved XPI is available. No unsigned ZIP is advertised as a signed update.
- Publication compares every non-signature file byte-for-byte (SHA-256) with
  the exact ZIP submitted to Mozilla, checks ZIP integrity and signature-envelope
  presence, and refuses version downgrades or differing same-version files.
  Firefox itself verifies Mozilla's cryptographic signature when installing.
- The feed will reference a same-origin immutable XPI with a SHA-256 update hash.
  Subsequent versions must still be Mozilla-signed; the installed feed allows
  normal browser update checks, rather than repeatedly loading temporary ZIPs.
- Installed signature acceptance, hosted pairing, capture and an actual automatic
  version upgrade are separate acceptance gates, not proven by packaging tests.

## Evidence and remaining acceptance

- Web and independent worker builds pass. TypeScript passes.
- Full suite after the route-fixture update: **638 passed, none skipped**.
- Targeted sync/worker/egress suite: 16 passed. Scheduler authorization, jitter,
  duplicate delivery, pauses, failure redaction and abort checks pass.
- Work logs/receipts: `work/hosted-processing-2026-11-02/` (private, not uploaded).
- Thirteen staged page/access checks pass. Anonymous scheduler requests return
  401; the real private credential plus forbidden parameters returns 400 before
  work. One authorized hosted pass returned completed=1, failed=0, waiting=0.
- The database receipt confirms completed work, ten pending jobs and the next
  nominal window `2026-11-03T02:00:00.000Z`. A compact post-pass inspection
  returned 989 owned JSON bytes; monthly estimated owned JSON was 47,429,882
  bytes against the app's 1 GB warning/backoff budget, with healthy status.
- Nine direct final-domain/old-domain checks pass after promotion. A staged
  deployment error/fatal log scan found no entries in its checked window; this
  is not ongoing monitoring or proof that every queued job succeeded.
- Still verify the first actual scheduled invocation, owner's hosted Zen
  capture/replay journey and second-device access with localhost off. The local
  server was not started during this release.
- Compare actual Neon/Vercel usage during normal use. No free-plan guarantee of
  unlimited activity or zero exhaustion is made.

Sources: [Vercel Hobby cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing),
[Mozilla update manifests](https://extensionworkshop.com/documentation/manage/updating-your-extension/),
[signed self-distribution](https://extensionworkshop.com/documentation/publish/self-distribution/).

## First independent daily observation — 3 November 2026

The saved daily receipt confirms completion at `2026-11-03T02:57:54.647Z`
(08:27:54 IST), with nine jobs pending and next nominal eligibility on 4 November
at UTC 02:00. This was observed before any manual processing call on 3 November;
localhost was off. The source marker is `vercel-cron`, and the prior platform
configuration receipt names this deployment and native daily schedule. Hobby's
older runtime logs were outside retention, so no past HTTP request log is claimed.

The compact check returned 988 owned JSON bytes. At that observation the app
estimate was 52,694,224 bytes. A later provider-project snapshot reports
176,201,761 transfer bytes for 1 November–1 December. Their scopes differ: prior
usage, auth/protocol overhead and other operations are excluded from the app
meter. The fresh recovery export later consumed a further 19,773,523 estimated
owned JSON bytes. These are point-in-time measurements, not quota guarantees.
