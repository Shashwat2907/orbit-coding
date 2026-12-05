# Orbit delivery order — owner update, 4 November 2026

This is the current work order and supersedes older “next” recommendations. The
owner wants a working personal app, prompt syncing/replies and a full website UI
redesign. Use the read-only project skills; do not change the skills directory.
Complete and report one checkpoint at a time without rebuilding working auth,
changing infrastructure or reopening long decorative-polish loops.

## Latest checkpoint — 7 November

[Core task workflow](core-task-workflow-checkpoint-2026-11-07.md) now has a
[written acceptance contract](core-workflow-contract-2026-11-07.md). Atomic focus
finishing, repeat-outcome rejection and retained late/stale drafts are live.
Tracker → journal is next, then revision scheduling and Dashboard/Roadmap
consistency. Zen/Safari updates and voice latency are deferred. The chosen visual
direction is Brilliant typography/personality, Linear simplicity/workspace and
Oryzo continuous product-camera motion for a later landing storyboard.

## New owner acceptance and defects

- Owner reports two genuine solves captured everything, with noticeable delay.
  Record real-solve capture acceptance, keep capture-to-website latency open.
  Field-level replay/timing correctness has not been independently audited here.
- Owner confirms the same data is visible on an iPhone. Cross-device visibility
  is accepted by owner report; no additional fake solve is needed to establish it.
- Owner supplied Mozilla's signed v0.8.24 XPI. All executable/resource bytes match
  the exact submitted ZIP. Only a terminal manifest newline differs; the checker
  now permits CR/LF removal only in that file and still rejects permission/code
  changes. Signature-envelope presence is checked; Firefox verifies the actual
  Mozilla signature. The signed artifact/update manifest are now published on the live domain;
  downloaded bytes/hash and browser download selection passed release checks.
- Newly explicit fix list: delayed solve visibility; slow Orby text responses;
  slow voice start; and the entire website's UI. These are current priorities.
- Daily controls have no new owner acceptance yet; check them through available
  tests/isolated journeys, then identify any remaining real-device-only checks.
- Backup packaging/restart verification is complete for available data. The
  independent copy/key destination decision stays pending and is not another
  multi-turn infrastructure project ahead of latency/usability work.

## Ordered checkpoints

First capture-latency improvements are live on the canonical site; see the
[capture checkpoint](capture-latency-checkpoint-2026-11-04.md): compact direct
acknowledgements and immediate visible-tab refresh. Live time attribution stays
open. Safari's UUID casing and repeated-pair revocation repairs are live; see
the [identity checkpoint](safari-pairing-repair-2026-11-04.md) and
[repeated-pair repair](safari-revocation-repair-2026-11-04.md). The owner confirmed
that it stays paired and syncs. Do not reopen this accepted journey without a
new failure. The first Orby text/voice latency pass is complete; its
[first server pass](orby-latency-checkpoint-2026-11-04.md) is live and removes duplicate
authorization/full workspace serialization for extension replies, parallelizes
bounded source reads and avoids a redundant speech workspace read. Complete
text/audio streaming and natural-device timing remain open. The owner asked to
move to other features. The first everyday task-completion repair is live:
[complete a task and finish its focus](task-completion-checkpoint-2026-11-04.md).
The revision-list checkpoint is live:
[explicit rescheduling of unstarted recalls](revision-rescheduling-checkpoint-2026-11-04.md).
Tracker filter results are now guarded against stale responses; see the
[Tracker checkpoint](tracker-controls-checkpoint-2026-11-05.md). [Journal notes and draft protection](journal-notes-checkpoint-2026-11-05.md)
are the next completed daily-control checkpoint. [Saved-chat and navigation drafts](saved-chat-drafts-checkpoint-2026-11-06.md)
now retain chat/note drafts across workspace navigation and browser Back/Forward,
protect later typing, and reuse unacknowledged request IDs. Full-page reload/OS
termination remains outside in-memory recovery. The [Tracker-to-journal layout checkpoint](tracker-journal-layout-checkpoint-2026-11-06.md)
now brings attempts ahead of supporting settings and groups Tracker filters.
Review this representative journey before extending the website redesign.

Mac-only Safari support was requested during checkpoint 1. The app now builds
locally; see [Safari checkpoint](safari-checkpoint-2026-11-04.md). Hosted pairing
support is part of the extension release. Apple signing/per-restart unsigned
activation remain explicit limits; this does not
move the remaining latency and daily-use priorities down behind visual work.

| Order | Work | Completion evidence |
| --- | --- | --- |
| 1 | Publish the verified signed Zen release and stable update feed. | Staged release checks; live signed download bytes/hash match; feed points to that file; Firefox downloads select it; owner-installed identity/pairing preserved. A real later version upgrade remains separate acceptance. |
| 2 | Fix solve-to-Tracker delay. | Measure verdict observation, capture queue, upload/acknowledgement and website refresh separately. Identify the actual bottleneck before changing cadence; prioritize new submissions over replay backlog and avoid duplicate uploads/AI work. Verify against natural captures with bounded data transfer. |
| 3 | Fix Orby text and voice latency. | Measure submit-to-first-text, answer completion and first audible speech separately, including transcription/turn ending. Remove avoidable waits and start useful text/audio sooner where supported. Check interruption, turn order, typed-versus-voice separation, quality and free-project quotas. Set a realistic latency target after the baseline. |
| 4 | Close everyday usability defects. | Check roadmap completion, revision list/bookmark flows, Tracker filters/manual tracking, journal/notes edits, saved chats, draft preservation and failure/retry states. Preserve real progress; use isolated data for actions that would falsely mark work complete. Record actual desktop/phone verification limits. |
| 5 | Redesign the complete website UI. | Establish one coherent design system, navigation/content hierarchy, typography, spacing, responsive layouts and purposeful motion. Cover Dashboard, Tracker, journal/replay, Revision/Review, Roadmap/resources, Chats/Orby, Profile/settings and account pages; public landing/onboarding below belongs to the same visual system. Include custom controls, scrollbars, clear loading/errors, overflow prevention and keyboard/reduced-motion support. Review one representative core journey before rolling the system through remaining screens. This must be more than a palette change. |
| 6 | Improve the learning loop. | Review insights tied to actual attempts and actionable next steps; reliable topics/metadata; dated company sources; useful revision planning; structured theory/resources and progress. Existing features should be checked and improved, not reimplemented wholesale. |
| 7 | Complete Codeforces and development coverage. | Real selected-problem/source/verdict handling, replay/timing and duplicate delivery on Codeforces; actual selected GitHub repository/change/reflection/resource journeys. Make browser-versus-file-upload/IDE coverage explicit. Native IDE tracking is later scope. |
| 8 | Polish editorial and coaching quality. | Generated C++ intuition, approaches, dry runs, correctness/complexity and editable code grounded in the owner's attempt; useful comparisons and quality evaluation. Editorial polishing stays deferred until these earlier checkpoints. Automatic generation continues. Further voice/mouth animation and natural delivery refinement follows functional latency work. |
| 9 | Finish public launch experience. | Accepted landing-page story/motion plus first-sign-in walkthrough, setup/pairing, public signup, verification/recovery delivery and abuse controls. Keep personal access working while public flows remain closed until ready. |
| 10 | Add opt-in interviewer mode and later integrations. | Appropriate stuck detection, professional interview-style hints/prompts, opt-in/privacy/assistance controls and evaluation. Multi-user scaling and richer IDE integrations follow demonstrated need. |

Resource accounting continues alongside normal use; compare actual provider
transfer/compute/storage against the app estimate and retain warnings/backoff.
Do not weaken quotas, validation or privacy to make response timings look better.
No free-plan lifetime-capacity guarantee is made.

## Backup explanation and boundaries

The backup is a spare recoverable copy of the account/progress and available
files if the main database or computer is lost. The existing 2.9 MB package was
unpacked and restored locally. An independent copy and protected original key/
owner ID are still needed for off-machine protection; the destination has not
been selected. The 1,846 unavailable historical file references remain disclosed.
Do not upload private backups to an assumed destination or ask for passwords in
chat. Existing recovery documents contain the precise coverage and procedures.

## Current evidence

Signed artifact, comparison receipt and focused verification logs:
`work/next-steps-2026-11-04/`. The staged public path is
`/extension-updates/orbit-0.8.24.xpi`, with its SHA-256 pinned in
`/extension-updates/firefox.json`. Live feed, exact signed download and browser selection are verified in
`work/safari-extension-2026-11-04/`. An installed automatic version transition
and a measured latency improvement remain unverified.

Dashboard hierarchy: [6 November checkpoint](dashboard-layout-checkpoint-2026-11-06.md). Current task, day plan and recovery controls retain their behavior; review this scoped follow-on before extending the UI pass.

## Roadmap weekly flow — 6 November

The [Roadmap checkpoint](roadmap-layout-checkpoint-2026-11-06.md) aligns the week
to Monday–Sunday, fixes continuation-only empty states, adds track filters and
opens revision planning from the weekly view. Existing preview/accept/undo and
completion protections remain. This closes one journey; Review and the remaining
website surfaces, full streaming and real-device latency remain open.

## Review evidence and next steps — 6 November

The [Review checkpoint](review-flow-checkpoint-2026-11-06.md) exposes supported
code observations and dated evidence, groups next steps/progress, protects feedback
against changed details and suppresses matching duplicate line-count findings.
Saved corrections and complete attempt history remain. The remaining Resources,
Chats and Profile/account surfaces, streaming and real-device latency still need
their own checkpoints. Editorial polishing stays deferred; generation stays on.

## Website text delivery — 7 November

Resources is deferred at the owner’s request. [Orby website streaming](orby-streaming-checkpoint-2026-11-07.md) now exposes incoming text before final answer completion, with guarded final saving, thread-scoped previews and preserved retries/drafts. Existing extension JSON and voice playback remain compatible; first-audio delivery and measured installed-device latency are next. Editorial generation continues; polishing remains deferred.

## Website voice delivery — 7 November

[Audio delivery checkpoint](orby-audio-streaming-checkpoint-2026-11-07.md): supported selected models can deliver audio chunks to the website player before the complete recording arrives, with one reservation/request, interruption and turn-order protections. Old models/installed extensions retain their existing path. Real-device audible timing and the extension streaming adapter remain separate work; no voice-quality or installed-device latency acceptance is claimed.

## Chrome voice checkpoint — 7 November

[The extension adapter](extension-audio-streaming-checkpoint-2026-11-07.md) packages the existing website audio-streaming pipeline for Chrome v0.8.25, without changing credentials, capture queues, permissions or the signed Zen v0.8.24 feed. Automated checks cover cancellation, bounded packets and legacy WAV. Real installed-device first-audio timing, response quality and animation polish remain open; no new infrastructure migration is needed.

## Chats recovery — 7 November

[Saved conversation recovery](chat-history-checkpoint-2026-11-07.md) makes failed opens/refreshes explicit and retryable, preserves drafts and existing messages, guards duplicate/stale history loads, and restores the reading anchor after prepending. This closes a daily-use reliability checkpoint; the full Chats/website redesign, real-device latency and remaining Profile/account surfaces remain separate work.

## Connection settings recovery — 7 November

[Connection forms](connection-forms-checkpoint-2026-11-07.md) now retain entries on
failed saves, show errors inside the dialog and protect newer edits/later forms
from delayed completions. Storage status has a scoped timeout/retry; unchanged
workspace revisions do not refetch it. Credential encryption, provider permissions
and API payloads remain. Availability preferences now have a separate recovery
checkpoint; this does not complete the website redesign or real-provider audit.

## Availability preferences recovery — 7 November

[Preference checkpoint](availability-preferences-checkpoint-2026-11-07.md): explicit
section saves, dated merge operations, conflict guards, retained failed/newer drafts
and protected dialog dismissal. Existing planning rules and account security remain.
Identity overflow/account surfaces and real-device latency are still open; full
website redesign remains separate. No extension reload is required for this change.

## Owner scope and visual direction — 7 November

Prioritize complete core workflows with a written feature contract before code.
Defer Zen/Safari updates and voice latency. Audit task completion, Tracker/journal,
revision scheduling, Dashboard/Roadmap consistency and saved chats sequentially.
For the redesign, owner selects Brilliant typography/personality and Linear
simplicity/workspace. NeetCode, Exercism and Codédex directions are rejected.
Explore Awwwards references for a distinctive landing story; do not rebuild the
current website while reference selection and core workflow repairs are underway.

Landing motion selected: B, Oryzo continuous product-camera sequence. Keep
Brilliant typography/personality and Linear workspace simplicity. Storyboard
later using real Orbit concepts; core workflows remain first.

## 8 November 2026 — Tracker/journal reliability

Completed the second core checkpoint: delayed comparison responses, stale history
errors and concurrent pagination cannot replace the current selection/snapshot.
Missing source is explicit. Replay retries retain the chosen frame and loaded events.
830 tests pass; actual components checked at desktop, tablet and phone sizes using
isolated fixtures. See `tracker-journal-reliability-checkpoint-2026-11-08.md`.
Next is revision scheduling and recall as a complete guarded journey. Keep automatic
editorials on; defer editorial polish, voice latency and Zen/Safari updates.

## 8 November 2026 — design work resumed

Owner explicitly resumed UI redesign. Shared workspace/Dashboard first, with the
current task before today's plan. Built local review on port 5215, using confirmed
Brilliant/Linear direction. Live product unchanged until visual feedback; later
inner-screen and landing work remain separate checkpoints. See
`workspace-redesign-checkpoint-2026-11-08.md` for source and verification boundaries.

## 9 November light-mode redesign revision

The owner rejected the initial local Dashboard composition as too plain and too
close to the old hierarchy. The replacement focuses on one full-width task workbench,
saved notes, compact agenda and explicit recovery/revision. Page purposes and the
remaining sequence are in [the page map](workspace-page-purpose-2026-11-09.md).
This remains local and has not changed the hosted app.
