# Current delivery order — 1 November 2026

The [personal product map](product-map.md) is the authoritative sequence:

1. Close the backup, transfer-budget and end-to-end capture acceptance gaps.
2. Deploy the personal SLC privately; verify it across devices without the Mac server.
3. Observe daily reliability and usage; maintain recovery and quota safeguards.
4. Improve Tracker, revision, roadmap, review and structured resources.
5. Finish real Codeforces and development coverage.
6. Return to editorial quality and Orby polish.
7. Add interviewer mode, first-use walkthrough, public onboarding/landing and later scale.

Google Sheets updates are removed. Editorial polishing is deferred; the owner
explicitly confirmed automatic generation stays enabled. The [active-transfer
checkpoint](active-transfer-checkpoint-2026-11-01.md) adds measured incremental
reads for external changes; [durable accounting/warnings/backoff](usage-budget-checkpoint-2026-11-01.md) are now implemented and enabled. Private deployment preparation is next; provider-billing/normal-use comparison and the fresh-solve acceptance check remain explicit. Do not reinstate old “next feature”
recommendations below. Hosting is deliberately early, not the final milestone.

## Historical checkpoints — context only

The entries below preserve past evidence and limitations. Statements such as
“next,” “pending,” queue counts and provider choices reflect their original date;
they are not the current backlog. Use the product map for current priorities.

# Completion-first delivery — 15 October 2026

**Current scope — 1 November:** editorial polishing is deferred at the owner's
request; do not make it the next implementation priority. Google Sheets write-back
is removed, including its actual 26 queued updates and connection, while imported
roadmap/progress are preserved. [Removal and backup checkpoint](sheets-retirement-2026-11-01.md):
599 tests/builds pass, actual runtime restarted, Zen grant preserved, and a fresh
private backup restored/reopened with all 2,430 available file references.
1,846 historical references remain unavailable. Next priorities are operational
recovery/independent hosting and ordinary capture acceptance, without expanding
editorial polish or reintroducing Sheets. Automatic editorial generation remains
unchanged unless the owner answers the separate pause-generation question.


**Zen works / next daily-use checkpoint — 1 November:** owner acceptance plus
a real active Zen grant and fresh editor event are confirmed. The worker saved
a recent completed pass. [Current daily-use checkpoint](daily-use-checkpoint-2026-11-01.md)
supersedes the older pending-pairing entries below. The next checkpoint is
automatic editorial/insight reliability: 21 analysis jobs remain (including budget
deferrals and three exhausted retries). Another 26 jobs await optional Sheets
setup. A new Zen solve → timing/replay → generated editorial remains to verify.
Public hosting and signed automatic updates are not yet complete.


**Zen permanent install handoff — 1 November:** two verified signing archives are
ready in `~/Downloads/Orbit-Zen-signing-v0.8.22`. Review sources reproduce all 89
package files exactly; 38 focused tests pass. The owner will use their own Zen
browser for Mozilla login and unlisted signing. Do not request preview sign-in.
Nothing is uploaded/signed yet; permanent installation/restart acceptance and
automatic update delivery remain pending. See the [Zen checkpoint](zen-extension-2026-11-01.md).


**Zen pairing repair — 1 November:** [v0.8.22 checkpoint](zen-extension-2026-11-01.md).
Native Zen reproduced the explicit-port match-pattern failure. Firefox packaging
and tab discovery are repaired while exact-port relay isolation remains enforced.
50 focused tests and isolated native localhost/127.0.0.1 pairing pass. v0.8.22 is
copied and hash-verified in the owner's existing `Orbit-Zen-v0.8.21` folder; the
running website serves the matching ZIP. Owner Reload → Orbit-tab refresh → Pair
activation is still pending. No reinstall/account change/data reset is needed.


**Zen installation accepted — 1 November:** the owner's screenshot confirms the
actual v0.8.21 popup in Zen. It still says Pairing needed. Proceed to pairing the
existing account in Zen, then verify capture; do not repeat installation/setup.

**Browser change — 1 November:** the owner now uses Zen. A separate
[Firefox/Zen v0.8.21 test package](zen-extension-2026-11-01.md) and exact-origin
pairing support are prepared; website downloads choose the browser's package.
Actual Zen installation/capture acceptance and permanent Mozilla signing remain
pending. Arc-only queued recordings remain in Arc; do not reset/uninstall it or
claim that moving browsers transfers its queue. No new Orbit account is needed.

**Replay backlog — 1 November:** [v0.8.20 checkpoint](replay-backlog-2026-11-01.md).
Bounded thirty-event packets and continuous queued-work draining replace the
two-event bottleneck. Thirty new events use five database transactions; retries
preserve time and can repair missing migrated source files. The popup separates
recordings from submissions/history scans. 591 tests and builds pass; app/worker
are running under the personal supervisor. Actual Arc activation/drain remains
pending. Pairing and queued recordings must not be reset.

**Live update repair — 31 October:** [capture delivery checkpoint](live-capture-refresh-2026-10-31.md).
Reproduced three connection-wait failures in twelve concurrent reads; fewer
round trips and the two-connection personal profile completed all twelve. The
rebuilt web app is running; extension v0.8.19 adds post-capture page notifications.
Protected saves retry unrelated workspace conflicts while preserving drafts.
585 tests and builds pass. Actual updated-extension activation and fresh Arc
capture → visible Tracker acceptance remain pending; do not reset login/pairing.

**Owner acceptance — 31 October:** the owner confirmed Arc sign-in and restored
Tracker data. A real SQL session and continuing queued delivery were observed.
The [Neon database/own-auth migration](managed-personal-restore-2026-10-31.md) and
local running-app checkpoint are accepted. Extension v0.8.18 runtime activation,
fresh capture acceptance, resource observations and missing-file recovery remain;
the public web app is not deployed. Do not ask the owner to repeat sign-in.

**Actual migration — 31 October:** [restored target and running services](managed-personal-restore-2026-10-31.md).
The owner created the new private account. Actual Neon records/files are restored,
backup/restart and reader checks pass, the web app is running at localhost:5173,
queued extension uploads are arriving and the 20-minute worker completed a pass.
576 tests pass. Extension v0.8.18 is mirrored to the existing loaded folder; actual
browser activation and a fresh capture remain unverified. Sign-in/Tracker
acceptance is now confirmed above.
Original data and the manifest of 1,846 unavailable recovery references are kept.
No public deployment is claimed; the app processes still run on the owner's Mac.

**Latest checkpoint — 31 October:** [managed personal recovery](managed-personal-restore-2026-10-31.md).
A separate Free-plan PostgreSQL project is prepared; real hosted own-auth and a
3,224-record recovery rehearsal pass. 1,463 files are recovered, 1,846 are blocked
in the original bucket and remain explicitly referenced. 567 tests/builds pass.
Actual target import/start awaits the owner's private password setup. App-owned
authentication remains; no web deployment, public signup or paid service occurred.
Managed background polling is bounded to allow idle sleep. Original data is retained.

**Current priority — 31 October:** [egress investigation and repair](egress-investigation-2026-10-31.md).
Repeated full-history reads under `orbit_app` explain the dominant pooler traffic;
the owner's approximate daily pooler figures total 197 GB. Revision-checked
snapshots and database-side commit comparison are implemented; 561 tests/builds
pass. Old app/worker stay stopped; live transfer acceptance and exhausted quota
are unresolved. Investigate usage before choosing or provisioning another host.
The owner now accepts a managed database with Orbit-owned backend/authentication;
the earlier requirement to self-host the database is superseded. No provider is
selected, and the rejected Supabase login migration remains rejected.

**Migration plan — 31 October:** [explicit sequence and SQLite alternative](migration-execution-plan-2026-10-31.md).
Complete a reconciled recovery inventory, real owned database setup, same-UUID
private login/restore, working-loop acceptance and verified backups before any
hosted cutover. PostgreSQL is the current recommendation; a SQLite port requires
an explicit choice and the separate acceptance work in that plan. No switch or
provider action occurred during planning.

**Latest checkpoint — 31 October 2026:** [production dependency repair](dependency-security-checkpoint-2026-10-31.md).
Hosting selection is paused at the owner's request. Production dependency
advisories are reduced from 7 to 0; 558 tests, builds, own-auth HTTP fixtures and
an archived-data restore/restart pass. The full development/legacy toolchain
still has separate advisories. Own database provisioning, newer-data recovery
and real online/device acceptance remain before daily use or deployment.

**Active checkpoint — 31 October 2026:** [Orbit-owned authentication](owned-auth-checkpoint-2026-10-31.md).
The owner rejected the Supabase auth migration and any replacement BaaS. The
old server is stopped and its active provider settings retired; cloud records
and private backups remain. Own-service account setup/recovery is implemented
and tested with the existing session API. Finish owned database provisioning,
current-data recovery and real-device acceptance before deployment. An eligible
zero-cost host remains unprovisioned: the owner selected Oracle, but account
creation is blocked by payment-card eligibility. The owner then asked to skip
Oracle/Azure options; hosting research/provisioning is paused.
See [Oracle preparation](../infra/oracle/README.md). Do not
substitute a laptop-only final product.

**Earlier checkpoint — 31 October 2026:** [personal-use repair](personal-release-checkpoint-2026-10-31.md)
reuses PostgreSQL for private evidence, restores 1,308 verified archived objects,
receives genuine queued captures and patches Next to 16.4.3. 551 tests/builds pass.
Supabase Auth also returns HTTP 402 due exhausted egress; automatic processing is
paused. The tested owner/password-preserving independent login migration was
rejected by automatic approval review and is NOT applied. The owner subsequently
declined it explicitly; do not request approval again or execute it. No new host, paid service, public
signup, source data deletion or scaling work was enabled.

**Online-sync clarification — 29 October 2026:** personal use still requires a
hosted shared workspace across devices, independent of the owner's laptop. Use
the [personal online architecture](personal-online-architecture.md) for the
current decision: retain the existing app/Postgres/private files/one worker on
one hosted server, measure/optimize actual use, and defer public launch/scaling.
SQLite is feasible but not an automatic migration. Eligible zero-cost hosting
without a card remains unresolved; local startup is only a rehearsal. No live
provider or data change occurred while writing this plan.

**Current priority — 29 October 2026:** finish reliable personal use for the owner
with a single-machine stack. The [personal-use plan](personal-use-plan.md)
supersedes the historical public-launch/scaling sequence below. Public signup,
email delivery, marketing polish and scaling are deferred; existing functionality
is preserved. Current-data recovery, dependency security, owner migration and
actual daily-workflow acceptance still matter. No runtime cutover or deployment
is implied by the new opt-in personal launcher.

The user changed the delivery priority: finish the working product before spending
more time polishing individual visuals. Preserve the current design. Fix visual
defects when they obstruct a real workflow, including accessibility and mobile use.

**16 October cost constraint:** use free tiers only. Do not enable paid Supabase
features, paid Render workers, usage top-ups or billing upgrades. The Supabase
organization is confirmed Free. Use a bounded scheduled worker run for the initial
hosted release; an always-on paid worker is no longer an authorized default.
Scheduling/usage limits and cold starts must be visible acceptance limits.

## Core release order

1. Independent storage: owned Postgres records, private object storage, explicit
   legacy-owner mapping, full migration dry run and recovery including new writes.
2. Autonomous processing: durable jobs, leases, retries, quota recovery, provider
   sync and generated/repairable editorials while browser and Codex are closed.
3. Verify learning journeys: capture → attempts/replay/timing → categorized findings
   → editable C++ editorial → revision/roadmap completion → profile/contest data.
   Keep source coverage and missing data visible; do not invent historical timing.
4. Private deployment on Render or another independent Node host, with real Auth,
   device pairing, account isolation, backups, restore and operational monitoring.
5. Resolve remaining integration/device failures and public-account readiness.
   Do not describe simulated tests as verified installed-device behavior.

Current checkpoint — 17 October: the real local workspace has been copied and
reconciled into the restricted native Postgres/private-Storage runtime. Original
learning data is preserved and the old writer is frozen. The native recovery
archive passed a disposable restore and exact preservation check. Two-client
concurrent saves passed after unchanged-record writes were removed.

Real account sign-in and Tracker opening are now confirmed by the user and
server-verified session diagnostics. The two preceding credential failures did
not move or delete learning data. Installed pairing, fresh Jump Game replay,
automatic editorial processing and recovery after new native work are now verified
as detailed below. Fresh accepted-attempt timing and hosted operation remain.

The free Render blueprint and a disabled GitHub Actions scheduled runner are
prepared in source. A single pass now has an execution deadline and returns
failure for failed ticks. No service, repository, secret upload or schedule has
been activated. The first attempted live pass was blocked by automatic approval review; the
user then explicitly approved automatic processing with the configured unpaid
Gemini project. The bounded real pass completed successfully, preserved captured attempts/notes/
editions and wrote its durable receipt. No AI request was due in that initial pass;
a subsequent automatic editorial is verified below. Hosted closed-tabs operation
still needs acceptance. See [the cutover checkpoint](native-cutover-checkpoint.md) and
[free hosting instructions](free-tier-hosting.md).


## Late implementation: Orby interviewer mode (deferred)

Requested by the user on 15 October; not part of the current implementation.

- An opt-in mock coding interview alongside LeetCode, distinct from ordinary help.
- Follow a professional coding-round flow: clarify the problem and constraints,
  discuss an approach, implement, test edge cases, explain complexity and reflect.
- Use the current problem, code and conversation to understand progress.
- When the learner appears stuck for a sustained period, offer “Would you like a
  hint?” rather than revealing an answer. Inactivity alone must not mean failure;
  allow quiet thinking, pausing, dismissal and control over interruptions.
- Offer graduated hints and follow-up questions, with optional voice conversation.
- End with an evidence-based debrief of reasoning, implementation, communication,
  testing and independence. Separate observed behavior from uncertain inference.
- Reuse the existing capture/privacy controls. No additional surveillance. No
  unsolicited intervention in real live contests or interviews.

Acceptance later: complete a mock round from start through debrief, retain context,
test silence/pauses and hint escalation, and save the session for later review.

17 October follow-through: the approved real pass and local continuous worker
are running, and a revision-4852 archive containing new native writes passed a
network-disabled restore/identical retry. Fresh installed-device capture after
owner migration is now verified below. Hosted closed-tabs operation remains an
acceptance gate.

Native extension follow-through: v0.8.11 fixes old-owner queue blocking while
preserving all held events, prefers localhost for fresh local pairing and clears
stale connection errors/dates. Its package and 25 capture-related checks pass.
The user completed installed reload/re-pairing and fresh recording. A held-capture
review/export control remains before public-account readiness; nothing is
automatically reassigned or deleted.

Installed native acceptance update: Jump Game recorded a real source change and
three focus pulses; the private replay reconstructs two states without gaps.
Observed time was 18.793 seconds engaged and 0.505 seconds editing. Verify final
timing attachment on the next genuine accepted submission. A recovered submission
also triggered an automatic complete three-part C++ editorial; submitted source
was preserved. Generated alternatives have not been compiled or formally graded.
The v0.8.12 queue protection is packaged/tested, not yet verified installed.

Hosted device access now supports only the configured HTTPS origin, retaining
Auth/owner/token checks; real deployed proxy and installed-device acceptance remain.
See [the hosted pairing preparation](hosted-device-checkpoint.md). Free hosted resources and schedule remain
disabled. Platform/contest reconciliation and absent Sheets credentials remain
separate verification/setup work.

## Late implementation: public landing page and onboarding (deferred)

Requested 17 October, alongside the previously deferred interviewer mode. Do not
start a marketing redesign while the core learning journeys remain incomplete.
The private release can ship before this work; public launch needs a clear entry
page and onboarding.

- Explain Orbit's coding journey: automatic capture, personal problem journal,
  evidence-backed insights, recall and an opt-in coding profile, with Orby in context.
- Show only verified product behavior; label future capabilities. Use anonymized
  demonstrations, never the owner's notes, source, account details or voice.
- Provide clear sign-in, extension installation/pairing, privacy and support paths.
  Explain replay controls, free-service limits and connection/quota failures.
- Design mobile-first using the project's read-only design/motion skills. Preserve
  the restored app design unless a separate redesign is requested.
- Decide public entry routing later without breaking existing workspace/journal
  links. A landing page alone must not enable public registration or expose profiles.
- Before inviting other users: verify empty new-account onboarding, ownership,
  consent, disconnect/revocation, held-capture handling and account deletion/export.

Acceptance: a new visitor can understand the product, reach sign-in, install/pair
the extension and see first captured work without an agent. Keyboard/mobile,
privacy and error paths work. No invented testimonials, results or free-forever promise.

The complete staged delivery sequence is in [implementation through deployment](implementation-through-deployment.md).

17 October learning follow-through: the real native audit finds 96 recall
opportunities, including 60 without slots; the initial schedule is unapproved.
An early selected-revision matching/completion bug is fixed under 350 passing
regressions. No real dates or outcomes were changed. Undated recall scheduling,
fresh completion/timing and provider completeness remain acceptance work. See
[the revision checkpoint](revision-roadmap-checkpoint.md) and
[the implementation plan](implementation-through-deployment.md).

## Scope update — tracker, platform breadth and review quality (17 October)

The [feature completion scope](feature-completion-scope.md) is authoritative for
these newly requested requirements. Next implementation: platform topics/tags,
metadata backfill and manually adding a tracked problem/resource. Then personal
revision bookmarks/named lists and useful, actionable reviews. Verify Codeforces
independently of LC. Structured theory units must use Open resource, ordered
learning content and recall-based completion; they are a later checkpoint. Detailed
web-development workflow remains a discovery item, not a completed integration.

The landing brief now explicitly calls for interactive 3D, Orby-led product
storytelling and purposeful motion using the attached skills, with mobile,
reduced-motion and WebGL fallbacks. It stays deferred with interviewer mode.

Hosting is not locked to Render: compare Workers compatibility and eligible free
VM capacity/operations before choosing. [Current research](hosting-alternatives.md)
records free-tier constraints and verification gaps. No host was created or changed.


17 October tracker checkpoint: platform topics, bounded automatic backfill, custom
topic filtering and manual unsolved LC/CF tracking are implemented. Personal edits
and duplicates are protected. See [verification](tracker-metadata-checkpoint.md).
Hosting selection is paused. Named revision lists are next; theory/resource
tracking, review usefulness and full CF installed acceptance remain open.

18 October collection checkpoint: named personal revision lists, canonical
bookmarks, reminders, ordering, archive/restore, filters and workspace search are
implemented. [Verification and limits](revision-lists-checkpoint.md). Scheduling
selected bookmarks is next; no dates or progress are changed by collecting items.

18 October scheduling checkpoint: selected saved problems now produce a bounded
capacity-aware recall preview, with same-problem task reuse, explicit unplaced
items, saved previews, adjustment, acceptance, dismissal and guarded undo. Private
local task progress creates no invalid sheet mirror job. See [verification and
remaining acceptance](revision-scheduling-checkpoint.md). Evidence-backed review
actions are next; real installed CF/profile reconciliation remains open.

18 October actionable-review checkpoint: direct owned evidence/bookmark actions,
private usefulness feedback and dismiss/restore, versioned guarded corrections,
source-quote checks and conservative resubmission/assistance handling are
implemented. See [verification and quality limits](actionable-review-checkpoint.md).
No claim of general AI correctness or real installed CF readiness is made.
Codeforces/platform reconciliation is next; hosting remains paused.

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

## Consolidated product audit — 19 October 2026

[Current audit](product-audit-2026-10-19.md) distinguishes implemented behavior,
fresh real-account/backend evidence, component-only checks and unverified device
journeys. Fresh regression: 414 pass; type checking passes. Local worker receipt
staleness was recovered operationally, with later automatic completions observed;
long-duration reliability remains a release gate. Next: Codeforces participation
and contest reconciliation, followed by real end-to-end capture acceptance.
Hosting selection and the late-stage landing/interviewer work remain deferred.

## Codeforces participation — 19 October 2026

[Participation checkpoint](codeforces-participation-checkpoint.md) now retains API
author types, separates official/virtual/practice/other activity from rated results,
and filters Gym as an independent venue. Live: all 59 submissions classify as
practice; no rated history is fabricated. Full-history aggregation, custom filters
and signed-in desktop/tablet/phone checks pass. A checked-out database connection
reset that killed the worker was fixed and covered by recovery tests. 422 tests,
type/focused lint and app/worker builds pass. Next acceptance is the installed
Codeforces submit → source/replay/time → journal journey; LeetCode contest rank
coverage and broader worker observability remain open. Hosting remains paused.

## Codeforces device acceptance preparation — 19 October 2026

[Acceptance steps and baseline](codeforces-device-acceptance.md) are ready. The
account has no Codeforces editor/source/timing captures yet; a 30-second real
website-editor check is awaiting the user before submission acceptance. Worker
logs now distinguish missing-workspace, not-due and busy/rescheduled waits, with
tick timestamps and lateness. 423 tests, types, focused lint and worker build pass;
an instrumented tick completed normally. Sustained background behavior remains
unverified. No installed-device claim, website redesign or deployment was made.

## Codeforces general Submit fix — 19 October 2026

The real test used `/problemset/submit`, 2276E, installed v0.8.11. An earlier
2275A reading event arrived, but the general form was not recognized. The
[v0.8.14 fix](codeforces-general-submit-checkpoint.md) reads explicit problem fields,
separates same-URL selections and stops safely on an empty/invalid field. Context
and actual telemetry regression checks pass, along with all 427 tests, types,
focused lint and package validation. The live download serves the new ZIP with
unchanged permissions. Next: reload the existing installation and verify real
2276E source/replay/time before a genuine submission. Device acceptance is pending.

## LeetCode profile/contest reconciliation — 19 October 2026

The [profile-refresh checkpoint](leetcode-contest-checkpoint.md) removes the
permanent public-refresh lock after a signed-in browser import. Independent
section validation/failure handling retains saved history, while the profile
separates ranked results from entries without a reported rank. Live public source:
201 solves, 114 calendar days, two zero-rank entries and no overall ranking;
59 attempts preserved. 437 tests, types, focused lint, app/worker builds and real
signed-in desktop/tablet/phone checks pass. Upstream missing ranks remain
unrecoverable from the current response. Codeforces installed-device retesting
is deferred at the user's request. Next: editorial/coaching quality validation,
then sustained worker/release reliability. Hosting remains paused.

## Editorial/coaching quality — 20 October 2026

[Quality checkpoint](editorial-quality-checkpoint.md): version-4 consistency gates,
source-difference grounding, useful baseline summaries, causal-limit coaching
instructions and visible rejected replacements. Fixed job reservations that
mistook JSON key order for changed work. 450 tests, types, focused lint, app/worker
builds and signed-in responsive checks pass. Eight real drafts repaired with
personal editions preserved. Local audit: 147/147 snippets compile; 13 selected
implementations pass 164,232 bounded case executions. The exact older loop-counter
failure was repaired by the worker; a sorting-space refinement remains queued; this is not whole-catalog
correctness certification. Next: sustained worker reliability and lease/setup
waits. Installed Codeforces acceptance and hosting remain deferred.

The resumed worker completed a pass, then recorded a failure and account-lease
waits. These are explicit next-checkpoint reliability findings, not a claim of
sustained automatic operation.

## Delayed LeetCode solves — 20 October 2026

[Delivery checkpoint](sync-delivery-checkpoint.md): both reported real solves,
Generate Parentheses and Subsets, reached Tracker with Accepted verdicts and
captured code. v0.8.15 prioritizes verdicts over replay, uses two-event recording
batches, and retains failed entries without blocking unrelated submissions.
Backend retries skip already saved replay bytes; capture retries concurrent saves.
Disconnected Sheets jobs checkpoint setup only when it changes. Worker failures
now expose sanitized stages/codes. 456 tests, types, focused lint, app/worker builds
and extension validation pass. Owner reloaded the extension; an ordinary worker tick completed in 26.7 seconds.
Future genuine-solve latency and sustained worker operation still require observation.

## Editorial generation receipts — 20 October 2026

[Receipt checkpoint](editorial-receipts-checkpoint.md) is implemented and checked.
New drafts expose provider/model/time/outcome/returned tokens; failed replacements,
local references and unrecorded older drafts are distinct. 465 tests pass. Real
Find Target Indices repair returned 3,522 Google tokens and published successfully;
the prior sorting-space correction is resolved. Desktop/tablet/phone checks pass.
Next reported defect: typed coaching replies incorrectly acknowledge a voice check.

## Typed, dictated and call input — 20 October 2026

The shared coaching prompt incorrectly described every turn as transcribed text.
Current-turn input origin is now explicit in requests, durable jobs and saved
messages. Typed/dictated turns normalize to text even if a stale voice flag is
present; old clients remain compatible. Website composers and extension v0.8.16
label origin from the actual submission source. Known history turns carry source
labels, while old unlabelled turns stay unknown. Voice acknowledgements require an
explicit latest delivery check and never claim microphone/audio verification.
A real Gemini check with saved Count Good Numbers context and deliberately stale
voice mode produced a coding hint in text mode with no voice-check acknowledgement.
No verification messages were added to the saved chat; the real request consumed
one ordinary coaching allowance. Installed-device retesting of v0.8.16 remains.
All 470 tests, types, focused lint, app/worker builds and extension validation
pass. The local app is responding and the restored worker completed two passes
without failures; sustained operation and the installed extension remain separate
verification boundaries.

## Local extension development updates — 20 October 2026

[Development updater](extension-development-checkpoint.md) replaces repeated ZIP
handling with source watching and in-place builds to the owner's confirmed loaded
folder. v0.8.17 adds local revision checks and reloads only after coding tabs and
the popup close and background work is idle. One initial browser Reload is still
required; Arc access was not approved, so installed activation is unverified.
Store-based production updates remain part of the deferred release work.
All 477 tests, focused lint, extension packaging and real-folder checks pass.

## Background processing visibility — 20 October 2026

[Processing status](processing-status-checkpoint.md) adds a private read-only view
in Profile: last completed worker pass, saved schedule, late/retry/unknown states,
active sync reservation and complete pending-job counts by work type and wait
state. Failure receipts preserve the last successful run. Real checks found 13
Sheet jobs needing setup, with no pending editorial/coaching jobs at those reads.
483 tests, focused lint, type/app/worker builds and signed-in desktop/tablet/phone
checks pass. Browser-unsent events, liveness, provider correctness and sustained
uptime are explicitly not inferred. Genuine solve latency and the deferred
Codeforces device journey remain acceptance gates; no hosting work was started.

## Bounded sync recovery — 20 October 2026

[Work deadlines and cancellation](sync-deadline-checkpoint.md) close the missing
overall limit on ordinary sync passes. Three-minute work cancellation preserves
checkpoints and AI claims, saves a fenced retry receipt and releases only its own
lease; late results cannot publish over a replacement. Codeforces waiters and push
delivery honour cancellation. All 490 tests, app/type/worker builds, focused lint
and built-process restart/deadline checks pass. The local runtime is updated;
genuine new-solve latency and sustained post-change operation remain unverified.
No extension update or UI redesign is required for this checkpoint.

## Private release candidate — 20 October 2026

The latest user priority brings deployment forward; optional features no longer
block the private pilot. [Release source and launch steps](release-candidate.md)
are prepared. A separate extracted package installs cleanly, builds the web app,
extension and worker, and passes all 494 tests. Built production Auth and worker
process checks pass with synthetic transports. The legacy preview-file type-check
dependency and missing release migrations/directories are fixed. No features were
removed, private learning records were excluded, and no resources were published.
Hosting selection/account connection and actual hosted acceptance are next.

## Build next: interactive first-sign-in walkthrough — requested 21 October 2026

After successful first sign-in, guide a new user through a resumable setup using
Orbit's real controls: choose LeetCode/Codeforces/learning goals, connect a platform,
pair the extension, explain optional replay/timing consent, and create a first
revision list. AI-key setup is optional, with tracking usable without it. Highlight
the relevant control and verify completion instead of showing a passive slideshow.
Allow skipping, going back, resuming later and replaying the tour from settings.
Keep completion per account; never reset existing progress or silently enable capture.
Keyboard, mobile and reduced-motion paths must work. This is recorded for the next
implementation phase, not implemented as part of the landing presentation pass.

## Delivery clarification and Supabase independence — 28 October 2026

The user explicitly clarified: complete the remaining implementation **before**
deploying. “Make haste” did not mean publish now. Do not provision another BaaS or
paid service. Backend application logic already exists; hosted database, identity
and file storage are replaceable dependencies, not a reason to rewrite Orbit.
The [private filesystem checkpoint](self-hosted-storage-checkpoint.md) adds an
explicit persistent-disk adapter with current runtime/data unchanged. Full
Supabase removal, identity-preserving migration, real recovered object bytes and
end-to-end acceptance remain. Hosting selection can wait until those are ready.

## Oracle infrastructure choice — 28 October 2026

The user selected Oracle Always Free for infrastructure preparation. Account
signup/access is the current dependency; no Oracle connector, CLI profile or
existing account session was available. The official signup page is open for the
owner's private identity/card/password/terms steps. Proposed machine and explicit
cost/access checks are recorded in `infra/oracle/README.md`. No VM, network,
credential grant, paid upgrade or data migration has been created. This does not
revoke the requirement to finish implementation before application deployment.

**Later instruction on 28 October:** the owner has no card available and asked to
defer Oracle signup while continuing implementation. Do not request card details,
resume provisioning or open paid alternatives until the owner resumes hosting.

## Self-hosted sign-in checkpoint — 28 October 2026

The [authentication checkpoint](self-hosted-auth-checkpoint.md) adds an explicitly
selected Better Auth/PostgreSQL password-login/session path, private auth role,
durable login limits and verified-account worker discovery. Existing Supabase
configuration remains active and unchanged. The full suite passes 519 tests;
built Next sign-in and existing Supabase/public-auth/worker process checks pass
with isolated transports. This is not a live identity migration or public signup
completion. Next: standalone owner-preserving schema/data recovery, then finish
self-hosted public authentication/delivery and actual device acceptance. Saved
dependency advisories, including a critical Next.js entry, must be resolved with
tested updates before exposing a release. No infrastructure was created.

## Standalone schema and actual recovery evidence — 28 October 2026

The [recovery checkpoint](self-hosted-recovery-checkpoint.md) removes the hosted
identity/schema-role dependency for a new standalone target, preserves forced
row security and adds explicit owner-FK/auth-role preflight checks. An actual
17 October private archive restored 2,827 records and 1,371 files into local
persistent SQL/files, survived restart and produced a verified recovery archive.
525 tests, production web/worker builds, worker restart harness, TypeScript and
focused lint pass. Real identity/cutover/production-server acceptance is pending.

A new read-only current snapshot is saved privately: 3,009 records and 3,058 replay
events. Of 3,154 referenced files, 1,783 are absent from the validated local
archives; 64 old files have no recorded current-source hash; 1,307 match recorded
hashes. One direct newer-file download still returns Supabase HTTP 402. This is
a recovery blocker, not permission to discard or replace newer work. Keep the
live source and archives intact. Continue public-authentication implementation
and release security work while hosting/current-byte recovery await resolution.

## Self-hosted public email-auth implementation — 28 October 2026

The [public authentication checkpoint](self-hosted-public-auth-checkpoint.md)
implements email signup, confirmation/resend and single-use password recovery
with session revocation, a transactional SQL outbox, a standalone SMTP worker,
verified TLS and a durable default cap of 50 attempts per UTC day. 531 tests,
built app/mail-worker journeys, local TLS/downgrade checks, builds, TypeScript,
focused lint and learning-worker regressions pass. Existing styles and active
runtime settings remain unchanged; no real email or hosted migration occurred.
Real sender/inbox acceptance, operation/monitoring and self-hosted GitHub OAuth
remain. Next local priority: resolve release dependency security advisories;
the critical Next.js entry still blocks exposing the release. Current-file
recovery/owner cutover and Oracle are still deferred, not silently marked done.
