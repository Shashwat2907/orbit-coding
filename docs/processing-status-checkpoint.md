# Background processing visibility — 20 October 2026

Profile now includes Background processing below connection health. It reports
the last completed worker pass, next eligible check, recent/retrying/late/unknown
status, an active sync reservation and aggregated pending work. Saved update
details remain available in a keyboard-operable disclosure, including the
existing Sheet retry control. That older detail list remains limited to its last
ten entries; the new aggregate covers all saved non-complete jobs.

The authenticated read-only GET /api/processing uses the existing restricted
Postgres connection and owner-scoped repeatable-read transaction. It reads the
account's worker receipt, database time, reservation expiry and grouped job
metadata. It does not hydrate code, messages, job payloads or replay objects.
The response allowlists status fields and never returns lease tokens, provider
errors, credentials or model context. Owner selection comes from the verified
session, not request parameters. Anonymous reads return 401 and responses are
private/no-store. No schema, RLS, grant, Auth or bucket change was required.

Worker completion receipts now retain lastSuccessAt and the polling interval.
Failures preserve that successful timestamp instead of relabelling the failed
attempt as a successful run. Older completed receipts use their recorded lastRun;
older failure receipts without a success timestamp remain unknown. A check is
late after three polling intervals or 180 seconds, whichever is longer, beyond
its saved schedule. A live reservation is called sync in progress; it does not
identify the holder or certify that the worker/provider remains healthy. Expired
reservations do not imply activity. No reservation is stolen or deleted here.

The queue separates due work, future retry times, unexpired request claims,
missing setup and exhausted/conflicted/invalid jobs requiring review. It does
not infer a specific quota reason from old error prose. A completed worker pass
can coexist with waiting jobs. Browser-local unsent captures are explicitly not
part of these backend counts. Refresh status performs a read only, and neither
dispatches processing nor consumes an AI request allowance.

The panel polls every 30 seconds only while visible. Requests are serialized,
time-bounded, aborted on unmount and guarded against old request completions.
Failed refreshes keep the previous data but explicitly mark it possibly stale.
The UI does not claim continuous availability or hosted operation. The local
worker/computer must still run.

## Verification

- All 483 tests pass, including owner isolation, anonymous/forged access, an owner
  query parameter being ignored, receipt redaction, expired reservations, due/
  delayed/setup/claim/exhaustion groups, preserved successful timestamps after a
  failed worker pass and empty/error/status rendering.
- Focused lint, production type checking/app build, worker build and diff checks
  pass. The app and worker were gracefully restarted with the verified builds.
- Real restricted reads showed 13 pending jobs, all disconnected Sheet updates,
  and no pending editorial/coaching jobs in those snapshots. The signed-in UI
  displayed a recent completed worker pass and later a separate active sync.
  This is current operational evidence, not sustained unattended certification.
- Actual signed-in desktop 1280x1000, tablet 820x1180 and phone 393x852 checks:
  no document or panel horizontal overflow; refresh and explanation targets are
  44px; Space toggles the explanation and saved-update disclosures. Expanded
  saved details also fit the phone. The viewport override was reset afterwards.
  Screenshots: work/processing-status/{desktop,tablet,phone}.png.
- New unknown/failure/late states have domain/render tests; real provider failure
  or stopped-worker fault injection was not performed in the user's account.
  Physical devices, assistive hardware and long-duration worker uptime are not
  certified by these checks.

## Skill decisions

STE wording distinguishes a saved completion from liveness, a reservation from
worker identity, and server jobs from browser-held captures. better-ui: reuse the
restored palette and structural dividers, native disclosure/keyboard states,
wrapping single-column mobile content and 44px controls. No new motion, icons,
decorative surface or redesign. No actionable UI-polish findings on the inspected
surface; Approve inspected coverage only. Whole-app polish and assistive-device
coverage remain unverified. Supabase guidance: use the existing owner transaction
and RLS; no privileged bypass or new exposed table. The markdown changelog fetch
was unavailable; current official RLS documentation was consulted as a fallback.

Remaining acceptance is a genuine new solve's delivery latency, deferred installed
Codeforces source/replay/timing, sustained unattended recovery and real list/
resource/development journeys. Hosting choice, the landing page and interviewer
mode remain deferred.
