# Orbit: personal release product map

Updated 4 November 2026. The [latest owner feedback and ordered
checkpoints](next-steps-2026-11-04.md) now govern the work: signed Zen delivery,
Mac-only Safari delivery (development build/signing limits documented),
capture/Orby latency, daily usability, then the whole website UI redesign and
remaining feature coverage. Detailed milestone context follows below.

The goal is a **simple, lovable, complete personal app**: solve a problem, capture
the work, find it in Tracker, revisit the reasoning, and return for revision.
Your devices should sync without Codex, manual imports or an open Orbit tab.
Functional delays and daily usability come first. The owner has now explicitly
requested a complete website UI redesign; plan and execute it coherently after
those fixes, using the project skills without modifying them.

**Private deployment is milestone 2, before the remaining product expansion.**
Public marketing, editorial polish and interviewer mode are not launch blockers.

```mermaid
flowchart LR
  A[1. Close the personal-use gaps] --> B[2. Deploy privately]
  B --> C[3. Prove daily reliability and free-tier usage]
  C --> D[4. Improve the learning loop]
  D --> E[5. Finish Codeforces and development coverage]
  E --> F[6. Polish editorials and Orby]
  F --> G[7. Public onboarding and later features]
```

Prior daily-control checkpoint (7 November): [Profile activity recovery](profile-activity-checkpoint-2026-11-07.md). Captures now invalidate its activity read; failed refreshes retain the loaded data, and its database projection is leaner. Installed-device acceptance remains distinct from the synthetic browser tests.

[Connection-form recovery](connection-forms-checkpoint-2026-11-07.md) adds visible save/retry feedback and protects newer edits from late completions. [Availability preference recovery](availability-preferences-checkpoint-2026-11-07.md) adds explicit section saves, dated merges and conflict/draft protection. Existing account security/provider access is preserved.

## 1. Close the personal-use gaps — current work

This is a short release gate, not a rebuild of every existing feature.

| Order | Work | Completion evidence |
| --- | --- | --- |
| 1a | Make website backup work despite missing historical source files. Preserve available records/files, disclose gaps, protect restore. | Export and restore tests, empty source support, denied-read/outage rejection, no silent source deletion. Implemented in this checkpoint; activation/verification recorded below. |
| 1b | Add useful transfer accounting and a conservative usage budget. Check active capture as well as idle operation and a cold process. | Incremental reads plus [durable usage counters/warnings/backoff](usage-budget-checkpoint-2026-11-01.md) are implemented and enabled. The [delta checkpoint](active-transfer-checkpoint-2026-11-01.md) measures idle, capture, reorder and cold-reader scenarios. Compare normal-use estimates against actual provider consumption; cold-start/billing suitability remains to verify. |
| 1c | Close one real LeetCode journey in Zen: edit → submit → Tracker → journal → observed timing → replay → reopen. | One actual new attempt reaches all views without a manual import or lost recording. Existing history and fresh editor arrival are confirmed; the owner confirmed two genuine solves captured everything on 4 November, with delay. Diagnose latency and audit field-level timing/replay rather than repeating capture acceptance. |
| 1d | Check essential daily controls: finish a task, save a revision bookmark, retrieve a chat, retain a draft after a failed request. | Existing automated checks plus a focused real-workspace acceptance check. Fix blockers only; do not redesign the app. |

The [task-completion repair](task-completion-checkpoint-2026-11-04.md) is the
first daily-control checkpoint: confirming an outcome also closes its matching
focus session and saves the reflection atomically. The next
[revision-list checkpoint](revision-rescheduling-checkpoint-2026-11-04.md) adds
explicit previewed rescheduling of unstarted recalls. Saved-chat and real-owner
revision-list acceptance remain separate; no real task was completed to test this repair.

Tracker filter/result hardening (5 November): [checkpoint](tracker-controls-checkpoint-2026-11-05.md). Late responses cannot replace newer searches; retry keeps filters and failed reads remain distinct from empty results. The [journal-note checkpoint](journal-notes-checkpoint-2026-11-05.md) adds guarded conflict review, retained drafts on failed/in-flight saves and browser-leave warnings. [Saved-chat and navigation drafts](saved-chat-drafts-checkpoint-2026-11-06.md) now cover thread/view/back navigation, guarded send acknowledgement and retry identity. Full reload recovery and real-owner acceptance remain separate.


Privacy boundary for time: foreground, consented browser activity is an observation,
not an exact measure of thinking time. Offline thinking and VS Code work are not
measured by a browser extension. Keep active editing, engaged problem time and
manual session time distinguishable. Never infer historical solve duration from
submission timestamps alone.

## 2. Deploy the personal SLC — early release

Keep **Next.js/React + Orbit's own backend/login + the existing Neon PostgreSQL**.
Private source files are already in that database. Do not migrate storage or login
again to solve a hosting problem. No Supabase runtime dependency is required.

1. Use the [private deployment checklist](private-deployment-checklist.md) to verify an eligible zero-cost web host and a bounded background-job schedule.
   Check actual account eligibility, current quotas, sleep/wake behavior and job
   limits before selecting it. No credit-card-dependent VM signup or paid upgrade.
   A free always-on process is not assumed. The existing free Vercel account
   now hosts the web app at `https://orbit-coding.vercel.app`;
   [release acceptance](vercel-private-checkpoint-2026-11-01.md) is in progress.
   A private daily Vercel schedule is live; one real hosted pass and its saved receipt are verified in [the hosted-processing checkpoint](hosted-processing-checkpoint-2026-11-02.md). The first observed daily-window pass completed on 3 November at 08:27 IST with localhost off.
2. Build a private preview with HTTPS, private signup closed, existing owner UUID,
   restricted database roles, preserved encryption key and server-only secrets.
   Test that bundle assets, logs and downloads contain no credentials.
3. Run capture processing, Orby requests and due work independently of Codex.
   If the host sleeps, show a truthful reconnecting state and retain the extension
   queue. Job retries must remain bounded and idempotent.
4. Prepare a signed Zen release for the hosted origin and a stable update path.
   Preserve extension identity, pairing behavior and queued recordings. The
   currently approved signed local build does not yet have automatic updates.
5. Verify from two devices with the Mac's local Orbit server stopped. Check login,
   capture, history, a saved edit, replay and a due background job. Verify rollback
   and a private off-host recovery copy before switching the daily-use URL.

Deployment is complete only when this works without localhost or Codex. A build,
database migration or a successful localhost request is not deployment.

## 3. Use it daily and verify resource safety

- Observe an ordinary week of use: active solving, long histories, idle tabs,
  browser restarts, host restarts and interrupted connections.
- Compare application counters with the provider's transfer/compute/storage
  figures. Use enough headroom for backups, recovery and occasional cold starts.
- Alert before the budget and defer optional enrichment/analysis first. Keep
  essential records safe and clearly show queued/paused work. Do not run a tight
  retry loop when a quota or provider is unavailable.
- Schedule bounded private backups and rehearse a restore independently of the
  app host. A progress/source export excludes full replay; a disaster-recovery
  archive must cover replay, account data and the separately protected keys too.
- Keep health and queue failures visible so the owner does not have to monitor
  terminals. Never use artificial requests just to defeat a host's sleep policy.

**No free plan can be promised never to exhaust its quota.** The acceptance target
is measured normal usage with a safety margin, warnings and controlled degradation.
The historical repeated-full-history bug is fixed and regression-tested, but a
post-deployment monthly traffic guarantee has not been established.

## 4. Improve the learning loop after private deployment

Most controls below already exist. Verify and improve them rather than rebuilding.

- Tracker: reliable metadata/topic enrichment, latest-solved filters, manual
  tracking, platform/difficulty/company filters and direct journal links.
- Revision: named personal lists, bookmarks, reminders, scheduling selected
  problems into realistic slots, completion and later recall checks.
- Roadmap: clear completion actions, capacity-aware rescheduling, and a distinction
  between accepted code, assisted work and independent understanding.
- Review: findings tied to a specific attempt/change; one clear next action;
  confidence limits; feedback/correction that survives later processing.
- Resources/theory: structured chapters, learning goals, resumable progress,
  practice and recall; “Open resource” for theory rather than “Open problem.”
- Keep notes, user edits and source provenance through imports, retries and sync.

## 5. Finish platform coverage

**Codeforces:** test the real general Submit page and selected problem identity,
source capture, verdict/history refresh, duplicate handling and replay/timing.
The earlier 2276E test remains unverified. Explain file-upload/VS Code coverage;
do not present browser-only timing as whole-session timing.

**Development:** verify repository selection, captured changes/patches, linked
learning outcomes, reflection/review and return-to-resource workflows. Decide on
IDE integration only after the browser/GitHub journey is useful. A native IDE
tracker is later scope, not a hidden dependency for LeetCode release.

**Company tags:** keep linked sources and dates visible, refresh associations
when possible, and distinguish community reports from current interview frequency.

## 6. Polish editorials and Orby — deliberately deferred

- Complete and evaluate generated C++ intuition, brute/better/optimal approaches,
  correctness, dry runs, complexity and editable code around the owner's attempt.
- Make attempt comparisons explain the actual changed logic; avoid unsupported
  runtime claims and generic summaries. Preserve saved editorial edits.
- Make queue/budget failures recoverable without manually rewriting editorials
  in Codex. The owner explicitly confirmed automatic generation stays enabled; only polishing is deferred.
- Evaluate text/voice answer quality and source grounding separately from audio
  capture. Verify typed versus spoken input separation on the current Zen build.
- Improve speech start latency, natural delivery and robot/microphone animation
  only after the functional journey is stable. Silence-based turn ending has
  prior owner acceptance, not fresh verification in every browser/release.

## 7. Later product work

1. Opt-in Orby interviewer mode: interview-style prompts/hints, appropriate
   interventions when stuck, privacy controls and evidence of assistance.
2. First-sign-in interactive setup/walkthrough, extension install/pairing and an
   understandable first successful capture.
3. Public self-service signup, email verification/recovery and abuse controls.
   Reassess zero-cost feasibility before opening accounts to everyone.
4. Full website redesign is now explicitly requested in the current ordered plan.
   Landing-page story, responsive 3D entrance/scroll/motion and accurate product
   demonstrations, using the read-only design skills. Current design is not
   considered accepted. Keep accessibility and reduced-motion support.
5. Broader multi-user scaling, collaboration and richer IDE integrations only
   when real usage requires them. No distributed infrastructure now.

Google Sheets updates are removed from the product. Imported progress remains.

## Honest current status

| Area | What exists | What remains |
| --- | --- | --- |
| Account and data | Own login, restored Neon workspace, encrypted recovery, and owner-confirmed iPhone visibility on 4 November. | Off-machine/key protection and real disaster-restore acceptance. |
| Zen extension | Signed v0.8.24 supplied and content-checked; download/feed staged locally. Owner confirms two real solves captured. | Publish feed and signed artifact, address delayed visibility, verify an actual later automatic version upgrade. |
| Capture/replay/timing | Durable capture/replay/timing implementation; owner confirms capture of two solves and iPhone visibility. | Diagnose capture-to-website lag, independently check timing/replay details and browser restart behavior. |
| Learning workspace | Tracker, journals, roadmap/session actions, revision lists/plans, resources, review and chats implemented/tested. | Daily real-use checks, useful outcomes and the improvements in milestones 4–6. |
| AI | Bounded automatic processing, saved receipts and budget/backoff; nine jobs pending after the 3 November daily run. | Queue attention/quality work remains deferred. Completion of a pass does not prove every editorial is complete. |
| Egress | Incremental reads, bounded polling, durable owner/month result estimates, early warnings and optional-work backoff are enabled and tested. | Compare actual provider totals and normal-use/cold-start behavior; estimates exclude auth/overhead/earlier usage. |
| Recovery | Fresh 3 November backup restored and reopened offline: 3,313 records and 2,432 available file references verified. | 1,846 historical references remain unavailable. The encrypted account/progress package is prepared and restored locally. Off-machine storage, original-key/owner-ID protection and provider-usage reconciliation remain required. |
| Hosting | Vercel Hobby web/API release live; first observed daily run completed 3 November at 08:27 IST with localhost off. | Real hosted owner/device journey and second-device acceptance; normal-use quota monitoring. |

The backup repair in milestone 1a passes 601 tests with no skipped tests. Type,
lint, build and local activation results are recorded in the accompanying
[SLC backup checkpoint](slc-backup-checkpoint-2026-11-01.md).

## Scope discipline

Complete one checkpoint, verify its actual journey and report its limits. Finish
the personal release gate and deploy; do not loop through cosmetic approval or
wait for every late feature. A user action is requested only when the owner must
authenticate, activate a signed release or perform a genuine capture test.


Tracker/journal hierarchy: [6 November layout checkpoint](tracker-journal-layout-checkpoint-2026-11-06.md). Review this representative journey before extending the website redesign.

Dashboard daily-use layout: [6 November checkpoint](dashboard-layout-checkpoint-2026-11-06.md).

### Roadmap weekly flow — 6 November

[Checkpoint and verification](roadmap-layout-checkpoint-2026-11-06.md): coherent
weekly grouping, continuation visibility, track filters and direct revision-list
entry. No schedule rule or backend replacement.

### Review evidence and next steps — 6 November

[Checkpoint and verification](review-flow-checkpoint-2026-11-06.md): supported
code observations, dated evidence, filterable next steps/progress, retained
feedback and guarded source-version changes. No new provider or infrastructure.

## Website text delivery — 7 November

Resources is deferred at the owner’s request. [Orby website streaming](orby-streaming-checkpoint-2026-11-07.md) now exposes incoming text before final answer completion, with guarded final saving, thread-scoped previews and preserved retries/drafts. Existing extension JSON and voice playback remain compatible; first-audio delivery and measured installed-device latency are next. Editorial generation continues; polishing remains deferred.

## Website voice delivery — 7 November

[Audio delivery checkpoint](orby-audio-streaming-checkpoint-2026-11-07.md): supported selected models can deliver audio chunks to the website player before the complete recording arrives, with one reservation/request, interruption and turn-order protections. Old models/installed extensions retain their existing path. Real-device audible timing and the extension streaming adapter remain separate work; no voice-quality or installed-device latency acceptance is claimed.

[Chrome audio adapter](extension-audio-streaming-checkpoint-2026-11-07.md): v0.8.25 adds bounded, cancellable audio delivery to the coding-page guide, reusing the website player and authenticated speech route. The signed Zen v0.8.24 feed and installed Safari app stay unchanged. Actual installed Chrome timing/quality remains unverified; website UI/voice animation work stays open.

## Chats recovery — 7 November

[Saved conversation recovery](chat-history-checkpoint-2026-11-07.md) makes failed opens/refreshes explicit and retryable, preserves drafts and existing messages, guards duplicate/stale history loads, and restores the reading anchor after prepending. This closes a daily-use reliability checkpoint; the full Chats/website redesign, real-device latency and remaining Profile/account surfaces remain separate work.

## Core workflow contract and task audit — 7 November

[Written acceptance contract](core-workflow-contract-2026-11-07.md) now precedes
feature edits. [Task workflow checkpoint](core-task-workflow-checkpoint-2026-11-07.md)
closes repeat-outcome, atomic standalone finish, stale-step baseline and late-draft
loss discrepancies. Tracker/journal is next. Zen/Safari updates and voice latency
are deferred. [Visual direction](ui-reference-direction-2026-11-07.md): Brilliant
typography/personality + Linear workspace simplicity; landing reference research
continues separately from these core fixes.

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
