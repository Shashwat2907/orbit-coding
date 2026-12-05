# Orbit implementation through deployment

## Public entry before deployment — 20 October 2026

The user now requires the landing page and self-service onboarding before the
first deployment, with remaining feature work afterward. They chose open signup
and asked for an efficient free setup without an existing domain/email sender.
[The landing/onboarding checkpoint](landing-onboarding-checkpoint.md) implements
the public entry and account/setup journeys; [the free launch recommendation](free-launch-choice.md)
uses Vercel Hobby, existing Supabase Free and GitHub signup. Actual provider/account
configuration and hosted verification remain before activation. This supersedes
the historical placement of landing/onboarding after deployment below.

## Launch priority — 20 October 2026

The latest user direction brings deployment forward. Prepare and verify the
current private release before adding optional features. The earlier delivery
order below is historical where it conflicts with this priority. The concrete
source package, launch sequence and deferred scope are in
[the release candidate](release-candidate.md). Preserve the current UI.

Updated 17 October 2026. Complete functioning journeys in small checkpoints;
preserve the restored design and use the attached skills without modifying them.
This plan records future work, not authorization to publish private source, upload
secrets or turn on paid resources. The user has approved automatic private analysis
through their configured unpaid Gemini project.

## Updated delivery order — 17 October

The latest user direction pauses hosting selection and prioritizes the remaining
product features across platforms.
The detailed requirements and acceptance checks are in
[feature completion scope](feature-completion-scope.md).

1. Tracker topics/metadata and manual LC/CF problem tracking: implemented;
   [checkpoint verification](tracker-metadata-checkpoint.md). Finish user feedback
   before broadening scope. Generic resource tracking remains later.
2. Personal revision bookmarks/lists are implemented: see the
   [collection checkpoint](revision-lists-checkpoint.md). [Selected-item scheduling previews](revision-scheduling-checkpoint.md) are also
   implemented and fixture-verified. Retain
   the early-revision fix and existing roadmap completion safeguards below.
3. [Actionable review controls and source checks](actionable-review-checkpoint.md):
   implemented and isolated-case verified. Broader response-quality/outcome
   evaluation remains a release check.
4. Actual Codeforces journey and cross-platform profile/contest reconciliation.
5. Structured theory/resource units in a later dedicated checkpoint. Development
   workflow discovery remains deferred until the user decides its shape.
6. Finish automatic capture/analysis/editorial acceptance and prepare a release.
7. Select hosting after the low-startup compatibility/free-cost checks; deploy
   frontend/API, then verify autonomous worker operation and recovery.
8. Build the interactive 3D landing page/public onboarding and, separately, Orby's
   interviewer mode in the late implementation phase.

These are ordered checkpoints, not a simultaneous redesign or a claim that every
item has shipped. No new hosting resources are authorized by updating this plan.

## Candidate architecture

| Part | Initial deployment | Responsibility |
| --- | --- | --- |
| Frontend | Next.js / React on selected independent host (Render fallback) | Dashboard, roadmap, tracker/journal, chats, profile and responsive interactions |
| Interactive backend | Next.js server routes on that same service | Verified sign-in, owner-scoped reads/writes, direct extension requests and interactive coaching |
| Persistent services | Existing Supabase Auth, Postgres and private Storage | Accounts, progress/jobs, encrypted credential records, submitted source and retained replay |
| Background processing | Portable Node worker in bounded GitHub Actions runs | Due provider sync, analysis/editorial generation, timing settlement and retention/retries |
| Browser companion | Host-specific Manifest V3 extension | Supported coding-page observations, local retry queue, editor context, replay and Orby |
| Model provider | User-configured unpaid Gemini project | Contextual coaching and generated analysis; quota failures retain pending work |

The Node deployment candidate keeps frontend and interactive backend on one
origin. A Workers alternative requires its own compatibility validation before
changing that arrangement. Render is no longer the settled hosting choice. Persistent data stays
outside the web host's temporary filesystem. The worker remains separately executable;
it is not driven by an agent or a permanently open Orbit tab. A coding page still
must be open to observe new editing. No ChatGPT subscription is required to run
this architecture. Splitting APIs or changing queue infrastructure is later scaling
work, justified by measured load rather than a prerequisite for the private pilot.

## Current evidence

- Real Auth sign-in, Tracker opening and migration/recovery to native storage pass.
- Installed extension pairing and a real two-state Jump Game replay are confirmed.
- One recovered submission triggered an automatic saved three-part C++ editorial;
  completeness and exact preservation of submitted code pass. Alternative generated
  algorithms have not all been compiled or graded.
- Local worker processing runs without browser-triggered requests. Hosted scheduled
  operation with Codex closed remains unverified.
- HTTPS device pairing and host-specific packaging are implemented and fixture-
  tested. No hosted origin or deployed installed-device acceptance exists yet.
- 17 October read-only native audit: 739 tasks, 5 confirmed independent outcomes,
  no missing/cyclic prerequisites, no duplicate task IDs or reused completion
  evidence. 96 recall opportunities: 36 have slots, 60 are undated. The initial
  schedule is not approved. Six prior accepted learning attempts have stored timing;
  a fresh accepted solve after the native cutover still needs installed-device acceptance.
- LeetCode saved history contains two contest entries, both without a rank; neither
  establishes verified rated performance. Codeforces returned no rated contest
  history. Both connections have partial coverage. These are saved-provider
  observations, not a fresh comparison with the public profile or proof of completeness.

## Revision and roadmap checkpoint — existing safeguards

Finish the work loop: a due/selected task → real capture → accepted solve → short
learning confirmation → independent/assisted outcome → appropriate recall.

Implementation and acceptance:

1. Match a deliberate session to its exact problem/task. Early practice must not
   be misassigned to an older task merely because its revision date is in the future.
   Preserve original planned dates; do not credit old imports as new practice.
2. Completion requires the user's criteria/assistance confirmation. Reused,
   unrelated, fixture-only or stale evidence cannot complete another task. Keep
   self-reported work explicitly labeled and preserve prerequisites.
3. Separate recall opportunities from scheduled tasks. Give undated opportunities
   an actionable way into a capacity-aware preview; do not imply they are already
   scheduled, and do not silently create a 60-item compulsory backlog.
4. Reuse suitable existing revision slots first. Avoid duplicate open recalls for
   one problem, respect dependencies, capacity, absences and current progress.
   Record the reason/source and preserve the user's ability to dismiss or revise it.
5. Schedule changes remain a reviewable proposal. Accept/reject/adjust and undo
   must preserve progress made after the preview. Background sync cannot approve dates.
6. Check the task completion interaction and revision actions on desktop, tablet,
   phone and keyboard when those controls change. Keep existing styles and drafts.

Completed fix: explicit early revision matching and its session-backed completion
pass 350 regressions, type checks and web/worker builds. The local runtime is updated. Remaining: undated-opportunity scheduling and
real user completion acceptance. Do not mark this checkpoint finished from tests alone.

## Profile and contest reconciliation

1. Compare owned native reads with provider responses and signed-in extension
   observations. Keep captured-attempt counts distinct from provider lifetime solves.
2. Preserve combined and platform-specific views for solves, contests, ratings and
   heatmaps; deduplicate observations without adding the same activity twice.
3. Distinguish skipped, unrated/virtual, missing and genuinely ranked contests.
   Do not synthesize ranks, ratings, solve counts or personal performance claims.
4. Trace missing or stale fields to their source, show freshness/coverage and make
   retry/reconnect actionable. Correct data association before visual refinements.
5. Verify recent submissions open the matching journal and edits remain saved.
   Public/interviewer-facing sharing needs explicit opt-in; private data stays private.

Exit: saved profile totals reconcile with the returned source coverage, filters
work across platforms, and remaining unavailable data is honestly identified.

## Complete the automatic processing journey

1. Verify a new genuine accepted submission carries its recording episode and
   observed timing into the correct journal. Distinguish engaged, editing and
   elapsed time; uncaptured thought cannot be reconstructed retrospectively.
2. Confirm attempts, source diffs, notes, chats and statement feed the owned job.
   Preserve the submitted C++ and user edits. Missing inputs stay visible.
3. Validate generated brute/better/optimal references beyond schema completeness:
   correct constraints, intuition, examples, complexity and representative C++ checks.
   Do not execute captured user code inside the web/worker host; any future execution
   needs a separate sandbox. Never claim every generated solution is proven correct.
4. Verify retries, duplicate capture, delayed verdict/source, quota exhaustion,
   network interruption and restart. Keep one due inference per pass and durable
   claims/budgets; no hidden upgrade when quota runs out.
5. Treat company tags as sourced dated associations, not guaranteed interview
   frequency. Refresh through the documented source/import flow.
6. Verify optional Sheets/GitHub/calendar/reminder integrations individually when
   configured. Missing credentials remain a setup gap; do not block the core private
   pilot on optional integrations unless the user requires them for release.

Exit: capture → automatic processing → saved editable journal works without an
agent writing each editorial or manually syncing each attempt.

## Release preparation

- Prepare a clean private source repository and inspect exactly what would be
  uploaded, including tracked files. Ignore rules alone do not remove tracked data.
  Exclude personal seed/history, environment files, certificates, source snapshots,
  recovery archives, tokens, logs and generated private fixtures.
- Run functional tests, type/build checks and a fresh private recovery export.
  Verify owner isolation, cookie/session behavior, token expiry/revocation, payload
  limits and secure failure paths. Record known limits rather than claiming zero defects.
- Compare [hosting alternatives](hosting-alternatives.md), then review the exact
  selected service, HTTPS origin, free limits and zero-spend protections. Supply secrets privately through operator setup.
  Preserve the encryption key so existing credentials stay readable.
- Review real account balances and hard spending stops before any GitHub schedule
  is enabled. Prepared workflow variables are gates, not billing enforcement.
- Ensure database connection limits account for both web and worker pools.
  Keep the legacy writer frozen and avoid uncoordinated local/hosted processing.

Exit: reviewable release candidate, exact resource/settings handoff, recovery route
and rollback instructions. Account connection and private secret entry may require
user action; do not ask for passwords or keys in chat.

## Private frontend and backend deployment — conditional host selection

1. Complete the selected host's compatibility and free-cost gate first. The
   prepared Render blueprint remains the Node fallback; an eligible free VM or
   Workers path needs its own reviewed configuration. Build the host-specific
   extension ZIP and the app for the actual origin without using the frozen
   legacy Sites runtime.
2. Point it at the existing native Supabase data and preserved encryption key;
   this is application hosting cutover, not another learning-data migration.
3. Verify managed HTTPS and configured origin through the real hosting proxy.
   Confirm Supabase site/redirect settings where relevant to the selected login flow.
4. Sign in through the hosted page. Check Tracker, journal writes, notes/editorial
   persistence and private replay. Anonymous or another account must not gain access.
5. Download the hosted extension, retain the existing installation/held queue,
   choose Hosted Orbit and pair. Verify a new captured change and a real submit.
6. Exercise cold start, restart, failed capture delivery, retry and device revocation.
   Sign-in health alone does not prove database writes or provider access.

Exit: hosted interactive app and installed extension work together. A concrete
hosted sign-in/pairing check requires the user; a simulated token cannot replace it.

## Hosted worker and operational acceptance

1. Transfer the reviewed worker settings privately and run one bounded pass first.
   Inspect its durable receipt and actual results, not only process exit status.
2. Enable the prepared two-hour schedule only after the free-budget gate is met.
   It connects directly to persistence; it need not keep Render awake.
3. Observe a later scheduled pass with Orbit and Codex closed. Confirm pending jobs
   advance and fresh results appear when the user returns. Stop the local worker
   after hosted ownership of processing is proven; retain lease/retry safeguards.
4. Test provider limits, interrupted claims and host restarts. Document how to
   disable processing, rotate/revoke a device, inspect a failure and restore data.
5. Rehearse recovery after new hosted writes. Keep backups private and verify files
   as well as database records. Code rollback must not overwrite newer progress.

Exit: the private deployment operates without a local machine or ChatGPT session,
within documented free-service availability and quota limits.

## Deferred landing page and public onboarding

After the core private release, build a responsive public entry page, truthful
feature demonstration, privacy explanation and clear sign-in/extension setup.
Resolve public routes while preserving workspace deep links. Use anonymous demo
content. Public signup, shareable profiles and onboarding require separate
multi-account lifecycle tests; a landing page is not permission to expose progress.
The user's later brief requires an interactive 3D Orby-led experience, purposeful
motion, lighting/materials and mobile/accessibility fallbacks using the attached
read-only design/motion skills. See [the landing brief](feature-completion-scope.md#g-deferred-3d-landing-page-and-motion-design).
It is deferred; no landing implementation or app redesign is being started now.

## Deferred Orby interviewer mode

After the core release, add an opt-in mock interview: clarify constraints, discuss
an approach, implement, test, explain complexity and debrief. Offer graduated hints
when the learner requests them or accepts a quiet help prompt. Preserve thinking
pauses and interruption controls. Reuse context/voice/privacy controls; do not
intervene in real contests or interviews. Save the session and evidence-based
feedback without turning inactivity into an ability judgment.

## Free-service boundaries and future scale

Hosting selection is open: [the alternatives review](hosting-alternatives.md)
compares low-startup Workers with eligible free VMs and the current fallback.
Render currently sleeps a free web service after 15 idle minutes and says waking
can take about a minute. The extension/backend must handle that delay without
losing captures. GitHub scheduling is periodic and may be delayed; the initial
plan is not instant background AI. Gemini limits are project/model-specific and
must retain pending work on quota errors. Free services do not promise an always-on
scalable public service; scaling is a later explicit capacity/cost decision.

Reviewed official sources, 17 October 2026:
[Render free services](https://render.com/docs/free),
[GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions),
[Supabase pricing](https://supabase.com/pricing),
[Gemini rate limits](https://ai.google.dev/gemini-api/docs/rate-limits).

## User involvement

No action is needed for the current code/data checks. Later required inputs are:
connect/choose the private repository and hosting account if tools cannot access
them; enter server secrets privately; confirm zero-spend settings; sign in and pair
at the real hosted origin; use the next genuine solve for final timing acceptance.
Ask only when the specific step is ready. Never ask the user to resubmit a solved
problem or invent progress merely to make a test pass.

## Codeforces history follow-through — 19 October 2026

[History/profile checkpoint](codeforces-history-checkpoint.md) implements bounded
submission backfill, rejudge refresh, canonical retained solved counts and honest
rated-history coverage. Live check: 59 captured submissions, 37 accepted problems;
both history/rating endpoints succeeded. Automated checks: 398 passing. Installed
Codeforces work/submit/replay/timing and participation-type separation remain next.
No extension update, deployment or paid service was enabled for this checkpoint.

## Structured theory task follow-through — 19 October 2026

[Resource-learning checkpoint](resource-learning-checkpoint.md) now provides ordered
lessons, resume points, personal notes/summaries, recall answers and linked practice
inside existing theory tasks. Completion is explicitly self-reported and requires
the current unit's lesson/recall confirmations; it creates no accepted submission.
405 automated checks and responsive component checks pass. Existing curricula were
not bulk-rewritten. Standalone resource creation/collections, provider/course imports
and grading remain later; Codeforces device checks stay deferred at user request.

## Standalone resource library — 19 October 2026

[Saved-resource checkpoint](resource-library-checkpoint.md) adds Tracker → Resources:
article/video/course creation, both tracks, search/filters, duplicate protection,
lessons/notes/recall/resume and existing self-reported completion. Resources stay
outside automatic scheduling and coding solves; native owned storage and backup
support them without a new schema. 409 checks pass, with desktop/tablet/phone checks.
Provider/playlist import, named resource collections and detailed development
learning remain later. Installed Codeforces acceptance stays deferred; hosting
selection is paused. No real account sample records or paid services were added.

## Development evidence review — 19 October 2026

[Commit-review checkpoint](development-review-checkpoint.md) fixes existing development
activity: complete retained-history search/filter/paging, separate per-outcome
reflections, safe retries/conflict protection, draft guards, snapshot fallback and
an explicit route back to the learning task. Theory resources stay separate;
linking never completes an outcome. 414 checks and desktop/tablet/phone component
checks pass. Live GitHub import acceptance, complete upstream backfill and the
broader development-learning product remain unverified/deferred respectively.
No provider write, new AI call, deployment or paid service was enabled.
