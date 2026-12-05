# Live capture delivery and page refresh — 31 October 2026

The owner reported delayed Tracker updates, a refresh/conflict warning, and an
extension popup saying “Database request could not be completed. Please retry.”
The popup also showed no pending attempts/source snapshots. That error alone
does not establish that a captured attempt was lost.

## Confirmed causes and changes

- The personal profile allowed one learning-data connection with a five-second
  acquisition deadline. Twelve concurrent tiny, read-only revision requests
  reproduced the exact generic error: nine completed and three failed, taking
  5,513 ms. No credentials or learning data were changed. This reproduces the
  failure mode; no individual trace proves the screenshot's original exception.
- Transaction-local ownership, statement, lock and idle limits now share one
  parameterized query after setting isolation, reducing network round trips.
  All ownership limits, role checks and same-client transactions remain enforced.
- The private running profile now allows two learning-data connections. The
  identical twelve-read workload completed all twelve successfully in 2,461 ms.
  This benchmark does not establish latency for every workload.
- Direct uploads bypassed the website relay, leaving the page to discover them
  through its thirty-second conditional poll. Extension v0.8.19 sends a
  record-free hint to open tabs at the exact paired origin after acknowledged
  submission/profile deliveries. The same-origin/window handler coalesces an
  authenticated workspace refresh. Closed relays cannot fail/requeue an upload.
  Editor-only batches retain conditional refresh without notification storms.
- Rejected workspace commits have a distinct `workspace_conflict` response code.
  The client refreshes and retries at most twice only for actions with
  server-checked field/version preconditions. Original drafts/preconditions stay
  intact. Actual field conflicts, ambiguous network failures and unguarded
  operations are not automatically replayed. Genuine conflicting edits can still
  require review.

The twenty-minute idle processing schedule and bounded cache/SQL-diff egress
fixes remain. Notifications add no constant database polling. Daily transfer and
compute observations remain outstanding.

## Verification and running state

- **585 tests pass**, none skipped: actual background/relay/workspace handlers,
  acknowledgements, origin checks, notification failures, retries, drafts,
  isolation, transaction limits, immutable files and low-transfer reads.
- Production web build, TypeScript and independent worker build pass. Focused
  lint passes for the new helper, HTTP boundary and repository. Including the
  existing WorkspaceApp reports its existing explicit-any/hook lint backlog;
  this is not a clean full-codebase lint result.
- All twenty extension scripts pass Chromium UTF-8/syntax validation. v0.8.19
  was mirrored to the existing Downloads folder and downloadable ZIP, without
  resetting pairing or queues. Automatic reload waits until coding tabs and the
  popup are closed; actual Arc activation remains unverified.
- The rebuilt web app runs at localhost:5173. Sign-in/Auth health return 200;
  unauthenticated workspace/processing reads return 401. The restarted worker
  kept its twenty-minute interval and deferred to its existing next-run receipt,
  without charging/processing a duplicate job on restart.
- At 10:40 UTC / 16:10 IST the owner session remained active, with 186 attempts
  (latest 10:27 UTC), 3,798 replay metadata events, revision 18141 and 50 pending
  jobs. Older queued replay deliveries continued. Aggregate checks did not read
  passwords, session tokens or raw source code.
- Arc computer-use inspection was not approved. A fresh installed v0.8.19
  capture → visible Tracker refresh has **not** been observed in Arc. Refreshing
  the website once loads this release's new client; subsequent notified captures
  and protected saves should not require a page refresh.

Private verification logs are under `work/online-restore-2026-10-31/sync-fix-*`.
No schema migration, new provider, billing change, public deployment or login
reset was performed.
