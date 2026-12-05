# Orbit product audit — 19 October 2026

Follow-through later on 19 October: the user successfully signed into the Codex
preview. The actual signed-in profile and resource/list/development empty states
were inspected; profile desktop/tablet/phone checks passed. Codeforces participation
separation and checked-out connection-reset recovery are now implemented with 422
passing tests. See [the new checkpoint](codeforces-participation-checkpoint.md).
The audit below records the earlier baseline; its pending-sign-in and pending-
participation entries are superseded by that checkpoint, not by blanket UI approval.

## Decision

Orbit is a working private beta, not a fully verified public release. This audit
supersedes the older shipping audit's runtime/migration status: the current local
application uses the independent Node/Next runtime with Supabase authentication,
owned PostgreSQL records and private object storage. Hosting selection remains
paused. Nothing was deployed and no paid service was enabled.

The user is signed in through Arc. The audit's Codex preview has a separate
signed-out session. This is not evidence of another login failure. Fresh
signed-in desktop/tablet/phone checks, real Arc frame pacing, microphone behavior
and installed-extension acceptance remain **not verified in this audit**. Recent
component checks with synthetic records are useful evidence, but are not a
substitute for those checks.

## Fresh evidence

- All **414 automated tests pass**, with zero failures; TypeScript checking passes.
- Nine anonymous private API reads return 401, covering workspace, tracker,
  problems, profile, chats, resources, development, export and search.
- Live restricted database inspection confirms eight private-schema tables with
  forced row security. The configured object bucket is private. These checks are
  not a comprehensive security penetration test.
- Current account snapshot: **253 problem records, 119 attempts, 49 attempts with
  code, 10 with timing**, and no missing task references or task/problem conflicts.
- **23 of 23 accepted attempts with code** pass the editorial structure checker.
  This checks required content, not algorithm correctness or C++ compilation.
- Replay storage contains **1,557 events across 121 episodes**, latest day
  18 October. This proves stored capture exists, not that every replay plays
  correctly on the current installed extension/browser.
- Unused-code/CSS scans found no justified production removal. Flagged native
  modules/worker entry points have explicit build aliases; analysis trash and
  framework dependency false positives must not be deleted as unused features.
  Whole-repository lint is not certified clean.

Read-only aggregate snapshot: `work/product-live-audit.json`, last refreshed
2026-10-19 11:46:52 UTC. It contains no code, notes, chat text or credentials.
Supporting test/type/unused/CSS logs use the `work/product-audit-*` prefix.

## Feature status

| Area | Implemented and supported by evidence | Remaining acceptance or scope |
| --- | --- | --- |
| Account and private storage | Independent sign-in, migration, owner isolation, private code/replay objects, conflict protection and backup/restore checks | Fresh preview session; new-user, delete/revoke and hosted recovery acceptance |
| LeetCode | Direct paired capture, source/context, submissions, bounded history sync, journals and profile data | History remains partial; two contest records have no rank; latest installed package and full end-to-end capture must be checked |
| Codeforces | Bounded complete API-history traversal, rejudge refresh, canonical solves and rated-history coverage | Account has 59 attempts/37 observed accepted problems; official/virtual/practice/Gym participation separation and installed submit/replay/timing acceptance remain |
| Tracker and journal | Search/sort/custom filters, personal difficulty, topics, manual tracking, attempts/diffs, notes, company tags, editable C++ editorial, replay | Topics on 212/253 records, 39 metadata states unrecorded; source gaps and fresh real-device replay remain. Historical missing code/time cannot be reconstructed |
| Company catalogue | 171 problem records matched to dated community associations | Pinned July 2026 snapshot; autonomous refresh and freshness checks remain. Tags do not establish current interview frequency |
| Automatic analysis | Durable jobs, retries/leases, free-budget guards, automatic attempt analysis/editorial generation and preservation of edits | Representative correctness grading, compiled C++ references, sustained unattended processing and provider quota/failure acceptance |
| Dashboard/roadmap | Planning previews, capacity checks, prerequisites, focus sessions, explicit completion and guarded recovery | Two schedule proposals await user acceptance; initial setup is unacknowledged. Nine Sheet jobs need connection setup. No dates were accepted during audit |
| Revision lists | Named lists, bookmarks, order/reminders/archive, recall plan previews, acceptance/adjustment/undo | Real account has no lists/bookmarks yet; actual accepted revision journey remains unverified |
| Review | Evidence links, conservative classifications, correction, usefulness feedback, dismiss/restore and next actions | Small test cases do not establish long-term usefulness; cross-problem personalization and dependent reanalysis need evaluation |
| Theory/resources | Standalone article/video/course capture, ordered lessons, notes/recall/resume and self-reported completion | Real account has no resources/units yet. Playlist/course imports, named resource collections and automatic curriculum structure remain |
| Development | Retained commit search/paging, task links, separate outcome reflections and safe retry/conflict recovery | No selected GitHub repositories or imported commits in the account; real import acceptance and full upstream backfill remain. Broader development learning is deferred |
| Orby | Saved chat library/context, intent handling, Markdown/math, line guidance, automatic voice turns and spoken replies | Prior user voice confirmation exists; fresh device check, latency/naturalness, response-quality benchmark and animation smoothness remain. Current context is code/DOM/cursor, not screenshot vision |
| Mobile/PWA | Responsive component checks, touch heatmap sizing, install/offline/push code paths | Physical mobile install, keyboard/safe areas, update/offline recovery and push delivery remain unverified |

Platform statuses are intentionally partial when coverage is incomplete. Codeforces'
zero rated-history entries must not be presented as zero contest participation.
GitHub has no selected repositories; Sheets and iCloud are disconnected, rather
than verified working integrations. API history coverage cannot prove invisible
private/group work. Do not generate sample progress to make an empty feature look
accepted.

## Background processing finding and recovery

The local worker process was alive, but its saved completion receipt was stale at
the start of the audit. One bounded existing sync pass completed without failure.
The continuous worker was then restarted with the current explicit configuration.
Several later automatic passes completed, and both platform receipts advanced.
At the final snapshot its completion was 11:46:35 UTC, next run 11:47:35, zero
recorded failures, and no active sync lease. The nine pending jobs are all Sheet
setup jobs, not failed editorial jobs.

This is a narrow operational recovery, not a proven root-cause fix. Waiting ticks
can also reflect a lease held by another sync. Add clear worker freshness/lease
diagnostics and verify sustained operation before deployment. Processing needs
the local server/worker and computer running today; there is no hosted unattended
service yet. No assistant involvement is required for each ordinary worker tick.

## UI and motion inspection

The read-only attached STE and better-ui skills guide this report. No redesign or
skill-folder edit was made. Main navigation exposes the current page; tracker
status filters expose pressed states. SelectionIndicator initializes its position
without an entrance flight; Orby has visibility/reduced-motion handling and a
fallback. Those source checks do not certify frame pacing or clipping.

| Severity | Location | Before | After required | Why |
| --- | --- | --- | --- | --- |
| HIGH | `app/workspace.css:16` | Heatmap hover scaling is outside a hover-capable media query | Gate hover scaling behind `(hover: hover)` and verify touch/keyboard selection | better-ui requires hover-only effects to avoid a latched visual state on touch; physical touch behavior not verified |
| MEDIUM | `components/WorkspaceApp.tsx:117` | Tracker section selection is communicated through CSS class only | Expose selected/pressed state using the correct control semantics | Assistive technology needs the same selection information as sighted users |
| MEDIUM | `components/WorkspaceApp.tsx:109` | Empty identity falls back to Shashwat and personal semester text | Use neutral account-aware empty states before public onboarding | Another invited/new user must not inherit the owner's personal presentation |
| Not verified | Orby, dialogs, search, navigation and physical mobile layouts | Prior component checks exist, current signed-in audit browser unavailable | Exercise live account layouts, keyboard, reduced motion and interruptible open/close; measure Arc frame pacing | Build/test success does not establish fluid animation or absence of overflow |

**Block** broad UI-polish approval pending the high-priority hover fix and live
checks. This does not invalidate tested tracker/storage behavior and does not
authorize another prolonged cosmetic redesign. Slow-motion replay in browser
Animations tooling was not run; all-screen contrast/accessibility is not certified.

## Ordered path forward

1. Finish platform acceptance: model Codeforces participation types, reconcile
   contest/profile coverage, then check real LC/CF capture → final verdict → code,
   time and replay → journal/editorial → revision/profile with Orbit's tab closed.
   Inspect the latest installed extension version first; v0.8.11 was confirmed,
   while the source/package is v0.8.13.
2. Close reliability and quality gates: expose worker freshness/wait reasons,
   prove sustained background operation, handle quota/provider failures, compile
   representative generated C++ and grade coaching/insights against real attempts.
3. Accept actual resource, list/recall and GitHub journeys in the real workspace.
   Choose GitHub repositories when that checkpoint is ready; do not seed fake
   records. Connect Sheet/calendar adapters only if the user wants them.
4. Finish usability defects and release QA: source findings above, signed-in
   desktop/tablet/mobile, Arc Orby motion, physical microphone/PWA, draft/conflict,
   offline queue, expiry/revocation and account-switch checks.
5. Finish public readiness: account-aware onboarding/empty states, export/delete,
   operational visibility and independent hosted frontend/backend/worker setup.
   Resume host selection only when requested; verify TLS, origins, deployed
   extension pairing, scheduling, backups/recovery, isolation and free-tier limits.
6. Build the interactive 3D landing page/onboarding and late-stage Orby interviewer
   mode. Full development-learning structure and richer vision remain explicit
   future work, not current shipped capability.

No new feature, user learning record, provider write, schema change, hosting
configuration or paid service was introduced by this audit. The already approved
automatic worker performed normal sync updates during operational recovery.

## Follow-through: LeetCode contest coverage

[Reconciliation evidence](leetcode-contest-checkpoint.md): public updates no longer
stop permanently after extension profile imports; successful sections refresh
independently. The real account's source reports two zero-rank entries and no
overall ranking. The profile now shows zero ranked results separately from those
two entries, with reported zero solves intact. 437 tests and actual signed-in
responsive checks pass; missing upstream ranks were not fabricated. Worker
completion ticks resumed after the build. Sustained reliability and AI content
quality remain release gates; Codeforces device acceptance stays deferred.

## Follow-through: editorial quality — 20 October 2026

The [quality checkpoint](editorial-quality-checkpoint.md) goes beyond structural
completeness: bounded C++ compile/execution checks found wrong traces, misleading
method ordering and broken generated snippets. Eight drafts were regenerated with
saved editions preserved; a later automatic worker repair brought compilation to 147/147 snippets. One
sorting-space refinement remains queued; later worker failure/lease waits need
reliability follow-through. Version-4 gates and visible
failure states reduce recurrence, and durable job equality now tolerates database
object-key reordering. 450 regression tests and responsive journal checks pass.
Worker/lease reliability and broader semantic grading remain release gates.

## Follow-through: delayed new solves — 20 October 2026

The owner reported Generate Parentheses and Subsets missing. Both real accepted
submissions were subsequently confirmed in private storage and signed-in Tracker
with their captured code. [Delivery fixes](sync-delivery-checkpoint.md) prioritize
verdicts over replay, bound editor batches, acknowledge already saved replay
without another object upload, retry capture conflicts and stop repeated
setup-only Sheets writes. The owner reloaded v0.8.15 and fresh recording events
arrived. 456 tests pass. Future genuine-submission latency, complete replay drain
and sustained independent worker execution remain explicit verification bounds.
