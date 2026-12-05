# Tracker and journal reliability — 8 November 2026

## Contract and delivered fixes

Feature 2 is specified in `core-workflow-contract-2026-11-07.md` before code changes.
Preserve the current graphite/porcelain workspace, guarded edits and provenance.

- Aborted comparison replies and errors cannot replace the selected submission.
  A comparison whose attempt ID differs from the requested ID is rejected. Prior
  source is hidden synchronously on selection, before effects start the next read.
- Loading earlier history has one in-flight request. Background refresh cancels
  obsolete pagination and disables earlier-page loading until its snapshot settles.
  Failed loads retain the existing timeline and retry the same offset.
- Current source unavailability has an explanation rather than an empty code block.
  Existing recorded comparison-reference rules remain authoritative.
- Replay append retries retain loaded frames and the selected cursor. Loading more
  pauses playback. No typing or missing source is synthesized.

No database schema, auth, provider, extension, polling frequency or AI-job changes.
Automatic editorial generation stays on; content polishing remains deferred.

## Verification

- Full suite: 830 passed (14 new actual-component regressions). Existing tests cover
  canonical association, filters, manual tracking, history paging, guarded note
  saves, source-reference gaps, replay reconstruction and timing union semantics.
- New delayed/out-of-order tests cover comparison selection, stale errors,
  mismatched attempt identity, duplicate paging, refresh-versus-paging races,
  missing source, an old deep-linked attempt and replay retry/cursor retention.
- TypeScript passes. Focused lint passes with the existing
  `react-hooks/set-state-in-effect` rule excluded; the preexisting journal
  fetch-effect diagnostic is recorded separately, not claimed fixed. No new lint
  category or broader suppression was introduced into product source.
- Actual TrackerBrowser, ProblemWorkspace and ProblemReplay with current CSS rendered
  against isolated API fixtures. Browser verified matching problem URL, submission
  switching, interrupted replay append/retry at frame 2/4, playback, note save and
  reopening. Desktop 1440×1000, tablet 834×1112, phone 390×844. Phone page width
  remained 390px; replay content stayed within its container. Screenshots retained
  under `work/tracker-journal-2026-11-08/`.
- STE keeps the explanations causal and bounded; Impeccable hardening guided race,
  failure, recovery and responsive checks. Current palette/layout preserved. Detector
  runs once, with incumbent styling outside this functional change retained.

## Limits and next checkpoint

Browser checks use isolated records, not the owner's account or physical phone.
Installed Chrome capture and multi-device sync are not recertified by this change.
No bulk reads, synthetic owner progress or Gemini calls were needed. Existing
30-second journal refresh remains; reducing unchanged reads is separate work.

Next: revision list → schedule preview → explicit accept → recall completion →
reschedule, with preservation of existing dates, assistance and completion evidence.

## Published release

Live at https://orbit-coding.vercel.app on 8 November 2026. Deployment
`dpl_Fk5TUysrFBvLyg4LjrR3ud55d6cc`; rollback
`dpl_8BFKGafT2mXmhyzbuc1JZeSArRHp`. All 44 staged and 39 canonical live checks
passed; canonical deployment is READY. No matching error/fatal runtime logs were
returned in the scoped 30-minute query, a limited observation rather than a
long-running reliability guarantee. Existing Chrome v0.8.25 and signed downloads
are preserved. The isolated preview server was stopped and its tab closed.
The owner's real signed-in journey remains a separate acceptance check.
