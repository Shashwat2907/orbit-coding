# Orbit complete project audit — 27 October 2026

## Decision

Orbit is a substantial local beta with implemented learning workflows. It is **not a completed public release**. The current release is blocked by private-object storage access, stale autonomous-processing evidence, public signup configuration and hosted acceptance. The landing presentation is implemented but has not received final design approval. Deferred features are not silently counted as complete.

This audit changes no application feature, account setting, learning record, AI allowance or provider configuration. The skills folder was read only. A local production preview was started with automatic processing disabled in that process for read-only inspection. No real inference, email, registration, submission, schedule approval or deployment was performed.

## Fresh evidence and limitations

| Check performed now | Result | Meaning / limit |
| --- | --- | --- |
| Full test suite | **506 passed, 0 failed, 0 skipped** | Isolated automated coverage; not proof of installed hardware or hosted operation. |
| Production Next build | Passed | Current source compiles and routes build locally. |
| Standalone type checking | Passed after build | An initial concurrent run raced Next's generated-type rebuild and reported missing generated files. The sequential rerun passed. |
| Independent worker build and process harness | Passed | Real local process crash/restart, durable claims, idle deduplication, graceful stop, failure status and deadline checks; provider/storage transports are fixtures. |
| Private/public production auth harnesses | Passed | Synthetic accounts verify cookies, sessions, isolation, PKCE, verification, redirects and recovery; no actual GitHub signup was performed. |
| Local public browser | Landing renders, Three.js ready, entrance reaches 100%, no captured warnings/errors, no horizontal overflow at observed 1280×720 | Current basic render check only. Earlier responsive checks are historical; physical Arc smoothness and design approval remain open. |
| Nine private API surfaces without a session | All return 401 | Workspace, Tracker, history, Profile, chats, resources, development, export and processing reject anonymous reads. |
| Real signup page | **“Account creation opens soon.”** | Public/GitHub/email signup flags are currently unset; a visitor cannot self-register in this installation. |
| Real private database readiness | Passed: eight private-schema tables, forced row security and restricted role checks | Permission/configuration inspection; not a comprehensive penetration test. |
| Real private object storage | **Bucket metadata request returns HTTP 402, StorageApiError** | Bucket/code/replay access is not currently verified. The exact provider restriction is not established; do not infer data loss or enable billing from this response. |
| Real account metadata | Read successfully through the existing restricted owner repository | Counts below are current metadata, not successful object-byte retrieval or fresh editor playback. |
| Full `npm run lint` | Failed: 2,783 errors, 28,517 warnings | Includes generated/scratch outputs and an inadequate ignore scope. |
| Authored application/source lint scope | **73 errors, 10 warnings** | 54 explicit-any errors; 7 ref, 8 state-in-effect, 1 purity, 2 hook-name/rules errors, 1 internal-link rule. Some hook-name reports are server helper naming; each needs triage. A passing build is not clean lint. |
| Unused-code scan | No unused dependency candidates | Unreachable list consists of analysis trash and three native/build entry-point false positives. No justified production feature removal identified. |
| Git/release state | 100 tracked changes, 221 untracked status entries; no remote listed | Untracked directories may contain multiple files. A reviewed, reproducible release checkpoint and private remote are still needed. |

Evidence: `work/audit-2026-10-27/` contains regression/build/type/lint/worker/auth logs, safe storage-stage diagnostics, source-lint JSON and aggregate live metadata. No secrets, code snippets, notes or chat bodies were printed in the aggregate report. Local Node is 26.4.0; the configured hosting target is Node 22 and still needs its own build acceptance.

## Current account snapshot

- 739 tasks, 12 statuses counted as completed by the existing task model; 2 pending schedule proposals; setup acknowledgement remains false.
- 263 problem records; 219 contain non-empty platform tags; 223 metadata states are ready and 40 have no recorded state. Ready does not necessarily mean the source returned tags.
- 181 problem records carry company associations.
- 133 attempts: 72 LeetCode, 59 Codeforces, 2 manual. 61 reference code objects; 19 have recorded timing. These are captured records, not lifetime platform totals.
- 35 accepted attempts reference code; **32 pass the current editorial structure checker, 3 do not**. This checker does not establish semantic correctness or whether referenced private code bytes are accessible today.
- 3,058 editor events across 181 episodes; latest event day 22 October. Event metadata exists; current object access and playback are not established.
- One revision list and one bookmark. No standalone saved resources, structured learning units or imported development commits in this workspace.
- No missing task references or task/problem conflicts found by the existing audit checks.
- 133 saved chat messages; **3 pending user messages**.
- Jobs: 63 done, 3 failed, 13 need setup, 1 pending. Open work types: 3 analysis jobs and 14 Sheets jobs. The counts do not by themselves diagnose why each job is in that state.
- Last saved completed worker pass: **20 October 2026, 23:18:21 IST**. Next saved eligible run: 23:19:21 IST that day. No active database sync lease at inspection. This is stale and cannot establish current automatic processing.
- LeetCode last saved sync: 24 October; Codeforces last saved sync: 22 October. These do not establish continuous operation today.

## Feature-by-feature audit

“Implemented” means source/UI/route behavior exists. “Verified” is qualified by the actual environment. A component fixture is not installed-device acceptance.

| Area | What is implemented | What remains |
| --- | --- | --- |
| Independent app/runtime | Next/Node frontend and API, independent Supabase Auth/Postgres/private objects; legacy Sites adapters isolated from the native runtime | Restore storage access, verify current real signed-in journey and deploy. The runtime no longer requires ChatGPT subscription hosting. |
| Accounts/privacy | Server-verified sign-in, allowlist/private mode, opt-in public admission, owner-scoped records, encrypted provider secrets, revocable device grants, export/restore and privacy explanation | Real public OAuth/provider configuration, new-user acceptance, self-service account deletion and complete lifecycle cleanup. Auth fixtures pass; current audit browser is signed out. |
| Dashboard/focus | Day/week view, availability, focus start/pause/resume/finish, planned/unallocated work, shared task navigation | Fresh real-device completion/recovery and calendar-driven acceptance; no new schedules accepted during audit. |
| Roadmap/planner | Prerequisites, capacity/buffers, proposal preview/accept/reject/adjust/guarded undo, explicit learning completion, independent vs assisted outcomes | Two real proposals await user decision. Current personalized curriculum is not a generic public curriculum builder. Whole real recall completion journey still needs acceptance. |
| LeetCode capture/sync | Paired direct transport, exact submission identity/verdict handling, source/context capture, bounded history, retries/deduplication, priority for verdict delivery | Complete historical failures/source are unavailable through public data. Verify next genuine solve's latency and current installed version, queued recovery and storage failure behavior. Prior Generate Parentheses/Subsets arrival was confirmed; this is historical acceptance. |
| Codeforces | API history traversal/rejudges, tags/rating, canonical solve counts, practice/official/virtual separation, Gym distinction, general Submit form recognition fix | **Real installed submit → verdict → source/replay/time → journal acceptance remains open.** Browser capture cannot measure native VS Code/file-upload work. Current 59 attempts/37 accepted identities are history evidence, not full device acceptance. |
| Tracker | Problem/attempt search, platform/status/company/topic/personal-difficulty filters, latest activity/latest solve order, manual unsolved tracking, canonical duplicate protection | Incremental metadata backlog (40 unrecorded); numerical Codeforces rating-range filter and live Gym metadata coverage remain follow-ups. |
| Problem journal | Attempt rail, source snapshots/diffs, insights, personal editorial, notes, coaching and replay tabs; links from recent work/profile | Current object access blocker; fresh signed-in edit/replay/conflict journey. Missing historical source/time cannot be reconstructed. |
| Solve time | Optional supported-tab foreground engagement/editing intervals, idle limits, episode/submission linkage; separate from manual focus sessions | An approximation of observable activity, not exact thinking time. Real accepted-attempt timing acceptance and cross-device/unsupported-editor coverage remain incomplete. Current metadata has 19 timed attempts. |
| Replay | Timestamped checkpoints/patches, selected-attempt episode and submission cutoff, scrub/play, explicit gap/expiry/single-state explanations, paged reads | Recheck current private objects and installed capture, expiry/deletion execution and interrupted/offline recovery. Prior real 52-event playback was demonstrated before migration/current storage failure. |
| Company tags | Dated pinned community index, exact slug matching, source links and provenance | No automatic freshness update. Current July 2026 source has no declared licence; obtain permission or substitute/remove it from public distribution. It does not prove present hiring frequency. |
| Automatic editorials | Durable analysis jobs; learner/source/context-aware intuition, brute/better/optimal where honest, C++ implementations, traces/complexity; editable personal editions preserved; validation/repair | 3 accepted-with-code reviews fail today's structure check and 3 analysis jobs are failed. Recover and evaluate them. Generated code is not compiled/graded automatically for every new draft. Historical 147/147 compilation and selected bounded-case checks are not current whole-catalog certification. |
| Generation provenance | Provider/model/time/outcome/token receipts, rejection history; local exact-match references disclosed separately | Older drafts can have unknown provenance. A local reference makes no Gemini call; queued/blocked work also does not imply provider usage. No new AI call was made during this audit. |
| Insights/reviews | Attempt changes, fix/pivot/refinement categories, evidence references, next actions, useful/not-useful feedback, correction/dismiss/restore, conservative assistance handling | Broader correctness and usefulness evaluation, cross-problem personalization and dependent reanalysis remain incomplete. Schema acceptance is not learning-quality acceptance. |
| Revision lists/bookmarks | Named private lists, multiple-list membership, order, notes/reminders, archive/restore, search/filter and selected recall planning | One real saved list/bookmark now exists, but full list → approved recall → authentic completion acceptance is still open. Generic resource collections remain later. |
| Structured theory/resources | Open resource actions, ordered lessons, resume, notes/summaries, recall checks, self-reported completion; standalone article/video/course library | No real resource/unit in current account. Test genuine learning workflow. Course/playlist import, automatic curriculum structuring, named resource collections and grading are later. |
| Development learning | Selected-repository import adapter, retained commit feed/search/paging, file snapshots/task links and per-outcome reflection/retry/conflict handling | No selected repositories/commits now; real GitHub acceptance missing. Full theory → exercise → project milestone → test/review workflow and IDE integration are not built. |
| Profile | Identity, observed/lifetime coverage distinctions, platform heatmaps, recent solves/journal entry, contest/rating views and background status | Actual LC source currently has two unranked entries; no ranks should be invented. Physical mobile/keyboard and complete coverage remain unverified. |
| Orby text/chat | Left-aligned assistant/right-aligned user, bottom composer, scrollable history, saved web/extension chats/context, Markdown/math, line navigation/highlight guidance, text/dictation/call source labels | 3 pending questions now. Fresh editor-location/highlight and cross-client continuation acceptance. No screenshot vision. Response quality and latest source-label fix on installed Arc need acceptance. |
| Orby voice | Backend transcription fallback, automatic silence-ended turns, natural Gemini WAV speech/device fallback, audio-linked lips/gestures and listening waveform | User previously confirmed automatic turns work. Still turn-based whole-audio generation; not streamed full-duplex/barge-in. Speech-start latency, noise/quiet speech, mixed identifiers, quota fallback and subjective motion need current device evaluation. |
| Extension updates | Source/package v0.8.17, in-place local folder mirror/watcher, local idle-safe reload wrapper preserving pairing/queue | Disk copy at confirmed Downloads folder is v0.8.17; active browser version/updater bootstrap is not proven. Watcher needs a running local process. Signed store production distribution/update channel is not established. |
| Background worker | Durable queues, claims, leases/fenced writes, retry/backoff/budget waits, cancellation/deadlines, saved status UI and public-owner discovery | Saved completion stale since 20 October; sustained unattended reliability is not verified. Hosted workflow is dormant. Free prepared schedule is every two hours, not instantaneous processing. Multi-user fairness/capacity/load tests remain. |
| Sheets | Targeted mirror/outbox, external-edit checks, readback and conflict protection | Disconnected; 14 open Sheets jobs. No current genuine authorized write-preservation acceptance. Not a core tracking prerequisite. |
| Calendar | Read-only iCloud CalDAV availability integration | Disconnected; authenticated calendar correctness and real capacity effects not verified. |
| PWA/push | Install/offline shell, reminder subscription/delivery paths and notification jobs | Physical phone/tablet installation, push delivery, offline/update recovery and expiry cleanup remain unverified. Offline shell is not proof of full offline app/capture. |
| Backup/recovery | Native migration, owner mapping, archive packaging and disposable exact-restore/concurrency checks | Fresh backup/restore including newest writes and hosted operational restore/retention drills still needed; object-storage access must work first. |
| Public landing | Real Three.js Orby, shared-clock 5.2-second entrance, GPU points, bold type, responsive framing, working sample product controls, CTA/wordmark and animated FAQ | Latest design not accepted; end-to-end scroll story and all prior creative requirements are not signed off. Physical-device frame pacing, reduced-motion/WebGL-failure and load/performance checks remain. |
| Signup/setup | Sign-in/signup/recovery forms, GitHub PKCE/email paths behind flags, empty private initialization and four-step `/start` setup | Real signup disabled today. Configure chosen provider and hosted callbacks, then complete a genuine new-user journey. Email signup/recovery need working sender setup. |
| Interactive first-sign-in walkthrough | Requirements recorded with skip/back/resume/control highlighting and optional AI/capture consent | **Not implemented.** The existing setup wizard is not the requested guided in-app walkthrough. |
| Interviewer mode | Scope/backlog recorded | **Not implemented.** Opt-in mock-round flow, timed hint offers, graduated assistance and saved evidence-based debrief remain later. |
| Deployment | Independent source package, Render/Vercel configuration and disabled bounded GitHub Actions workflow | No current independent hosted frontend/API/worker acceptance; no Git remote configured here. Choose/verify host, upload reviewed source/secrets privately, configure origin/OAuth, deploy, pair and run real closed-tab journeys. No paid resource authorized. |

## Timing: what the implementation really measures

`shared/problem-clock.mjs` only accumulates supported problem-tab activity while foregrounded. Recognized interaction renews an engagement allowance for up to 60 seconds. Editor activity has a separate allowance and editor-focus requirement. Capture samples intervals in bounded windows; accepted submission ends the current work allowance. Server-side evidence ties retained periods to the relevant episode/attempt.

This avoids recording raw keys, mouse paths or unrelated applications. It can miss silent thinking/reading beyond the idle allowance and all unsupported/native-editor work, and can include a short idle tail. It cannot establish exact human solve time. Judge runtime, time between submissions and a manually started focus session are separate measurements. Historical missing time is not invented.

## Technologies and practical scope

| Layer | Current technology | Next operational work |
| --- | --- | --- |
| App/UI/API | Next.js 16.3.4, React 19.2.6, TypeScript 5.9.3, Node; Tailwind/CSS, Base UI/Radix/Lucide | Clean source lint, release checkpoint, actual target-Node/host build, responsive/accessibility/performance acceptance. |
| Animation/3D | Motion 14, Three.js 0.186.1, native Web Animations, shared procedural Orby | User approval, reduced-motion/failure/device profiling and coherent later sections. |
| Data | Supabase Auth, restricted PostgreSQL through `pg`, owner transactions/private Storage; Zod validation; Drizzle retained | Resolve storage 402, current real read/write/recovery checks, pool/load budgets and multi-user lifecycle. |
| AI/audio | Google Gemini REST for coaching/analysis/transcription/TTS, durable per-owner jobs and local allowance tracking; browser audio/device speech fallback | Failed-job recovery, quality benchmarks, latency/streaming decision and provider quota handling. API key usage is separate from ChatGPT subscription. |
| Capture | Chromium Manifest V3 extension, content/page scripts, durable local queue and direct scoped device tokens | Installed LC/CF acceptance, hosted origin pairing, supported editor boundaries and store distribution. |
| Providers | LeetCode queries/browser capture; documented CF API; selected GitHub; Google Sheets; read-only iCloud CalDAV; Web Push | Real adapter acceptance, permissions/setup, source coverage/freshness and service restrictions. |
| Operations | Standalone Node worker, esbuild, proposed bounded GitHub Actions runner; Vercel/Render config; legacy Cloudflare paths retained | Provision/verify chosen free host and schedule, monitoring/alerts, backup/restore, load and free-limit acceptance. |
| QA | Node test runner, isolated PGlite/Postgres fixtures, production auth/process harnesses, ESLint/TypeScript, browser inspection | Keep unit/integration/device/host evidence separate; convert repeatable release checks into reliable CI. |

The configured hosting files are preparation, not a fresh pricing/plan assessment. No hosting capability, free quota or commercial eligibility is re-certified by this audit. Recheck current provider terms before activation. No new hosting platform migration is necessary merely to complete this audit.

## Ordered remaining work

### Before a usable independent beta

1. Diagnose the current Storage HTTP 402 through provider status/account limits; restore the private bucket without making it public or enabling paid services. Verify actual owned code/replay reads and a recoverable capture write.
2. Recover the 3 failed analysis jobs and 3 pending messages safely, preserving request allowances, submitted code and personal editorial edits. Verify 35/35 relevant editorial structures, then inspect representative correctness.
3. Restore and observe autonomous processing, rather than treating a worker build or one tick as uptime. Add operational freshness/failure alerting and observe genuine solve → capture → editorial latency with website/Codex closed.
4. Triage the 73 source lint errors, correct generated/scratch lint scope, freeze a reviewed release checkpoint, add the private remote/CI and validate Node 22. Avoid mass-deleting source flagged by a static scan.
5. Finish the landing design checkpoint and minimum accessibility/performance checks. Close known clipping/overflow and interaction defects; do not reopen every workspace visual component.
6. Choose the free hosting path at activation, set exact HTTPS origin and private secrets, deploy frontend/API and worker, configure OAuth, and verify cookies/isolation/pairing/retries/backup/restore at the real origin.
7. Run the genuine new-user path: signup → empty account → setup → pair → first capture → journal/editorial → recall. Decide whether the guided walkthrough is required for first public release or follows immediately after beta; it remains requested work either way.

### Before broad open signup

- Complete public account lifecycle/deletion and retention/export acceptance, device revocation/account-switch/held-capture handling and a multi-user security review.
- Resolve company-index redistribution permissions or replace/exclude that index.
- Verify free-service quotas and abuse/rate/capacity controls for open users, connection pools, worker fairness and observable failures. No scale guarantee from a single-owner pilot.
- Verify physical mobile/accessibility/offline/push where advertised; keep unsupported capabilities clearly labelled.

### After initial beta, as separately scoped product work

- Full Codeforces installed journey (earlier if advertised as full parity), numerical rating filters and unsupported-editor/IDE strategy.
- Deeper development learning, actual selected GitHub evidence and project/test-based completion.
- Course/playlist imports, automatic structured curricula, named resource collections and richer recall evaluation.
- Stronger longitudinal/cross-problem insights, larger C++/coaching quality benchmarks and optional streamed voice.
- Orby interviewer mode and the full guided walkthrough if not included in first beta.
- Autonomous company freshness, production extension distribution and broader operational scaling.

## Documentation hygiene

The README and several older checkpoints still describe D1/R2/Sites as active or v0.8.11 as current, while newer code/checkpoints supersede them. The release candidate also retains historical invited-only/deferred-landing language alongside the later open-signup scope. Consolidate these into one current release checklist; do not use the append-only history as a promise that every old acceptance item is done.

This audit is a completion inventory and current verification record, not approval of all UI states, a security certification, or a claim that every planned capability is shipped.
