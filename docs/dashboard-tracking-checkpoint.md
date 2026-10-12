# Dashboard tracking checkpoint — 12 October 2026

Implemented locally. The restored UI and all CSS remain intact. This is one
functional checkpoint, with user review required before the next feature.

## Working journey

1. Captured submissions enter the existing owned attempt pipeline. Acceptance
   marks the matching task solved; it does not establish independent understanding.
2. Dashboard selects that task for **Review learning**, rather than starting its
   solve again. Ordinary ready work still respects prerequisites, completed
   outcomes, deferred/blocked states, remaining steps and approved continuations.
3. Task review reads current linked evidence from the complete backend records.
   The page's recent-history limit cannot force a genuine captured solve into
   a self-reported completion. Local note/step drafts remain unchanged during reads.
4. Optional review focus preserves the task's accepted status. A second open
   timer and starting a completed/prerequisite-blocked task remain disallowed.
5. Criteria and assistance confirmation record the learning outcome. Evidence
   already attached to another completed task or explicitly linked to another
   task cannot complete a new revision, including a revision on the same day.
6. Recovery requests recover unfinished work. They cannot silently restart an
   already initialized roadmap. Dates and buffers remain unchanged until approval.

A late accepted-verdict update does not enqueue another task sheet update when
that task is already solved. Attempt identities, verdict history and source
snapshots retain their original records.

## Daily reads

- `GET /api/workspace?day=YYYY-MM-DD` authenticates the owner and validates the
  actual calendar date. Its domain projection counts every stored attempt and
  commit on that India-time day, before the ordinary workspace response's bounds.
- Preview rows remain limited to four submissions and two commits; their limit
  is not the daily total. The response contains compact record references rather
  than editorial/code payloads. Counts describe observed records, not complete
  lifetime platform history or mastery.
- Captured editor seconds come from the existing durable activity summary.
  For example, 99 seconds display as **1m 39s** rather than a rounded two minutes.
  Foreground capture still excludes uncaptured thinking/reading and idle periods.
- Loading, unavailable capture and cached reads are distinct. Read failures
  preserve cached observations; a cached count is labeled as a lower bound.
- Reads refresh after a workspace revision change, on focus and every 30 seconds.
  They are cancellable, and concurrent interval reads are not stacked. This is
  polling, not a claim of a continuously streaming cross-device connection.
- `GET /api/tasks?id=…` authenticates ownership and returns the current task's
  completion evidence. It does not replace editable notes or mutate progress.

Routes perform authentication/input checks and use domain/server modules for the
read model. Existing transactional saves and completion guards remain in use.
Active runtime is **D1/R2**; this checkpoint does not migrate to Supabase.

## Validation

- **54 focused tests pass**, including an isolated capture → acceptance →
  Dashboard review → completion → fresh revision journey, storage/reconciliation,
  India midnight boundaries, records beyond the 200-item cache, prerequisites,
  optional backlog, duplicate verdict handling and preserved recovery dates.
- Typecheck and production build pass. Changed backend/domain/task-review files
  lint clean. Whole-project lint retains **169 existing errors / 5,337 warnings**;
  it is not reported as passing.
- Live read-only browser check: **11 October has two stored accepted submissions
  and 99 seconds of captured editor activity**. Dashboard showed those values;
  its recent-work item opened the matching problem journal.
- Opening the dated Remove Duplicates task showed no current qualifying evidence.
  Its older accepted history was not presented as a completed new revision.
- Light/dark desktop, 820px tablet and 393px phone views checked without horizontal
  page overflow. The task review was checked on desktop and phone. No CSS, icon
  set or palette changes were made.
- Anonymous requests to both reads returned 401. Reads did not create synthetic
  attempts, practice completions, AI test conversations, source-sheet writes or
  schedule approvals in the owner's workspace.

Proof: ignored `outputs/dashboard-tracking/`. Test/build/lint logs are in
`/private/tmp/orbit-dashboard-*.txt`.

## Boundaries and next review

Installed live capture, cloud sync while the app is closed, sheet mirroring,
calendar access, microphone behavior and Postgres migration remain unverified
or unfinished as recorded in the capability audit. The initial schedule still
awaits approval; no dates were approved during this checkpoint.

Acceptance/review-focus states were exercised with isolated test records, not
by altering real outcomes. A newly captured solve flowing through the owner's
installed extension and a real learning confirmation remain **Not verified**.
Early practice association before a task's planned date, ambiguous revision
intent without a deliberate session, and precise daily splitting of older
cross-midnight focus sessions need separate capture/session follow-up. Stored
foreground editor time is the automatic day-level measure used here.

Review this Dashboard journey before broadening scope. The next functional
checkpoint can build on its trusted records; this document does not approve a
new visual redesign or declare the full release complete.
