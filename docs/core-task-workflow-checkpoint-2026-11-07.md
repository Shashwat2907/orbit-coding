# Core task workflow — 7 November 2026

Contract written before implementation: [feature contract](core-workflow-contract-2026-11-07.md).
Owner prioritizes complete core flows. Zen/Safari changes and voice latency are
on hold. Editorial generation remains enabled and polishing deferred.

## Reproduced discrepancies and repairs

1. A newly guarded request could rewrite an already completed learning outcome.
   The domain now rejects repeat completion even with the current task/revision.
2. Standalone focus finishing saved notes separately from time/reflection. The
   sessions endpoint now optionally takes a validated task draft and expected
   task fields; notes/steps/reflection/time persist in one commit. Legacy clients
   keep their existing finish path. A task draft is rejected on other actions.
3. Late task saves/completions could close the dialog and discard newer edits.
   One local action runs at a time, mount/edit guards preserve newer notes/steps,
   and successful acknowledgements update only the saved baseline. Reflection/
   assistance controls remain locked to the submitted turn while pending.
4. Remote instruction checks could silently become the expected baseline for an
   older local draft. The original task fields are now retained until save or
   explicit review. A changed-task view shows saved notes/status/check counts;
   choosing local or saved notes/steps is explicit.
5. A remotely closed timer could hide an unsent reflection. It remains visible
   and can be moved explicitly into task notes. Server errors are shown inside
   the task as well as existing workspace feedback. Phone inputs now use 16px.

No schema, auth, hosting, AI-provider, capture-queue or extension change. Accepted
submissions, demonstrated understanding and assisted/self-reported outcomes remain
distinct. Planned dates, unrelated tasks and timers are preserved. The optional
focus timer remains separate from observed editor/engaged time.

## Verification

- 816 tests pass. Both new route regressions failed before the repair. Actual
  task/session handlers run against isolated Postgres fixtures: atomic finish,
  stale-task rejection, failed commit rollback/retry, pause/resume accounting,
  repeated finishes/completions, criteria, prerequisite and resource-unit guards.
- Eight actual TaskWorkspace component regressions cover delayed/newer drafts,
  duplicate clicks, failed finish/start, unmount, reviewed remote edits and orphaned
  reflection recovery. TypeScript and focused changed-source/test lint pass.
- Actual component/current CSS, synthetic transport only: desktop 1280×720,
  tablet 820×1180 and phone 390×844. Failed finish preserves drafts; retry ends
  focus while leaving outcome in progress. Delayed independent completion keeps
  a newer note open and editable. A subsequent note save works after completion.
  Phone assisted/self-reported completion ends focus and saves reflection.
- Tablet dialog client/scroll width 794px; phone both 382px, 16px fields, 44px
  completion button. Existing dialog entry/exit/focus/reduced-motion behavior
  preserved. Mechanical TSX detector has no findings; the scoped textarea/target
  CSS correction was checked manually after the browser exposed the small font.

## Boundaries and next work

No real owner outcome, solve or session was created to test these changes. Tests
and synthetic UI do not prove all installed-device workflows. Full-page reload
and process termination do not preserve in-memory task drafts. Focus-time minute
rounding retains existing behavior. Real capture/replay timing remains separate.
Next contract/checkpoint: Tracker → journal identity, source/verdict, filters,
notes/replay and reopening; then revision-list scheduling and Dashboard/Roadmap
consistency. No whole-core certification or complete redesign is claimed.

## Published release

Live on https://orbit-coding.vercel.app . Deployment
`dpl_8BFKGafT2mXmhyzbuc1JZeSArRHp` is READY and assigned to the canonical domain.
41 staged and 36 live checks passed; five changed runtime files exactly match
the staged source. Rollback: `dpl_GXEFMAg2JkYqs486VwjHJVQSrve4`. No matching
error/fatal entries appeared in the 30-minute query; this is limited observation,
not long-term reliability evidence. No extension update is required. Browser tabs
closed, isolated server stopped and viewport reset. Release receipt:
`work/core-workflow-2026-11-07/release.json`.
