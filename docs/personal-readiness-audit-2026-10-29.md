# What prevents Orbit from being a low-maintenance personal web app

29 October 2026. Read-only product/runtime assessment; writing this report changes
no feature, account, data, provider, job allowance or running service.

## Assessment

Orbit is an implemented local beta with considerable automated coverage. It is
not yet a verified, unattended, hosted personal application. Its current critical
path is data availability/recovery, security, completed identity/storage migration,
eligible persistent hosting and real cross-device operational acceptance. Public
signup, additional 3D polish and the interviewer mode are not personal-release
prerequisites.

## Evidence dates and fresh checks

- Fresh local configuration inspection: origin is `http://localhost:5173`; Auth
  and object storage still select Supabase; public signup is off; the learning
  worker flag is on. A flag is not proof that its process is running.
- No TCP listener was found on port 5173 during this check. No real signed-in
  website/device journey was performed today.
- `.env.personal.local` does not exist. The personal/self-hosted candidate has
  not been activated. No Git remote is configured in this checkout.
- Next remains pinned to 16.3.4. The saved 28 October dependency report contains
  nine flagged entries: one critical, three high, five moderate. This is not a
  fresh registry audit, and an advisory entry is not proof of a reachable exploit.
- The latest complete automated run recorded 531 passing tests on 28 October.
  Later personal-launcher/release checks passed in focused runs. This report
  does not claim a new full-suite, deployment or physical-device pass.
- Current-file recovery inventory is from 28 October. Worker/job/feature account
  counts below are from the 27 October live audit and are not refreshed today.
  No new AI requests, storage retry sweep or provider account changes were made.

## A. Personal-release blockers

| ID | Problem and evidence | Effect on the owner | Required exit condition |
| --- | --- | --- | --- |
| B1 | No accepted hosted production installation; current origin is localhost and no web listener was found today | Opening Orbit still depends on a developer-managed local process; another device cannot use localhost on this computer | Stable HTTPS origin on an eligible persistent host, reachable from two devices without the owner's computer running |
| B2 | Private storage downloads returned HTTP 402 in the latest real check | Stored source/replay references can exist while their actual bytes are unavailable; complete journal/replay/new-write acceptance is blocked | Restore permitted source access or recover exact bytes elsewhere, then verify current source/replay reads and a safe new write |
| B3 | Of 3,154 current referenced files, 1,783 keys are absent from validated local archives; 64 older candidates lack a current-source hash | We cannot safely replace the current backend with the older complete archive and assume all recent progress survived | Recover/reconcile current bytes and metadata with explicit missing/hash states; never overwrite or infer deletion from missing local copies |
| B4 | Self-hosted Auth, PostgreSQL bootstrap and private disk adapters are implemented/tested but not cut over for the actual owner | Supabase remains a runtime dependency; changing an environment variable alone could break login, ownership or credential decryption | Preserve owner UUID/encryption key, privately provision the real credential, migrate complete data, verify login and rollback |
| B5 | Last saved completed worker pass in the 27 October audit was 20 October; long-running service operation is unverified | Provider sync, editorial processing and reminders cannot yet be trusted to finish without supervision | Hosted start-at-boot/restart behavior, fresh failure/status monitoring and sustained closed-browser processing with retry/restart evidence |
| B6 | Known dependency advisories remain, including a critical Next.js entry | An internet-facing release still has unresolved security maintenance | Compatible tested patches plus route/configuration review; no forced major-version autofix or security-clean claim from a build alone |
| B7 | Older archive restoration passed, but complete current records/files/auth/secrets backup and off-server recovery have not | A host/disk failure or lost key could leave progress or encrypted connections unrecoverable | Verified current backup, protected keys, off-server copy and an actual restore including new writes and the owner's identity |
| B8 | No complete two-device hosted acceptance after migration | A working local screen does not establish that capture, edits, replay, timing and background results stay consistent across devices | Real device A capture → device B view/edit → conflict/offline retry → replay/editorial/revision → restart test |
| B9 | Zero cost, no card, no new BaaS, persistent owned storage and unattended work have no currently verified eligible host among the checked options | There is no concrete online home that satisfies all current constraints yet | Confirm an eligible host and its hard free/persistence limits; do not assume SQLite or a free frontend host supplies durable storage |

The 1,783-file figure means incomplete local recovery coverage, not confirmed
remote data loss. The exact provider allowance causing HTTP 402 has not been
established from a usage breakdown. Do not enable billing or replace newer
snapshots with old bytes to bypass that uncertainty.

## B. Reliability and feature limitations

| Area | Current problem, gap or uncertainty | Personal-release significance |
| --- | --- | --- |
| LeetCode capture | Previous Generate Parentheses/Subsets recovery was accepted historically; current installed version, next real solve delivery, offline retry and new-source availability need rechecking | Must verify everyday capture; do not ask the owner to repeatedly resubmit solved work |
| Extension updates | Local mirror/watcher exists, but active Arc updater bootstrap was not verified; the watcher depends on a local process; no signed production update channel is established | Updates still require an explicit dependable distribution/setup path; pairing/queued events must survive |
| Codeforces | API history/rating import is implemented; actual installed submit → verdict → source/replay/timing → journal remains unverified | Cannot advertise equal LC/CF reliability; deferred owner test should remain explicit |
| Native editors | Browser capture cannot observe VS Code work or file-upload editing | Timing/replay must label missing coverage; a future IDE integration is separate, not implicit monitoring |
| Solve time | Foreground engagement/editing intervals omit unsupported work and quiet thinking beyond idle windows and can include a short idle tail | Observed time is an estimate; exact thinking time cannot be promised. Accepted-attempt and overlapping-device attachment still need acceptance |
| Replay | Checkpoints/patches, paging, scrubbing and gap/expiry states exist; current file access, interrupted capture and retention execution are not all verified | Real current replay must work after restart/offline delivery, with honest unavailable/expired explanations |
| Editorials | Latest account audit: three of 35 accepted-with-code drafts fail the current structure checker; three analysis jobs were failed | Clear backlog safely, preserve manual editions and verify generated draft quality; structure/compilation alone do not prove correctness |
| Coaching quality | Useful evidence checks and provenance exist, but model reasoning/complexity/optimization claims can still be wrong | A reviewed quality sample and visible uncertainty/correction/retry behavior are required; free quota/provider failures remain external limits |
| Pending chats/jobs | Latest account audit: three pending user messages, three failed jobs, 13 needing setup and one pending; counts not refreshed today | Explain each state and resume or cancel safely; a pending request is not a completed response |
| Voice | Automatic turns previously worked on the owner's device. Calls remain turn-based with whole-audio generation, no full-duplex streaming/barge-in | First-audio latency, noise, quiet speech, provider fallback and text/voice source handling need current installed-device acceptance |
| Orby/UI motion | Several scoped layout/motion fixes passed checks, but physical Arc smoothness and whole-app design acceptance remain open | Fix clipping/overflow/stutter where they block daily use; avoid another unbounded redesign |
| Tracker metadata | Filters/manual tracking work; latest audit had partial/missing topic metadata and outstanding metadata states | Missing tags must remain visible and editable; imports must not overwrite personal annotations or create duplicates |
| Company tags | Pinned community snapshot has no automatic freshness refresh; provenance does not establish current interview frequency; redistribution terms unresolved | Personal provenance/accuracy concern; resolve source rights before public dataset distribution, not an ordinary personal runtime blocker |
| Reviews/insights | Evidence-linked actions and corrections exist; broader usefulness/correctness and cross-problem personalization are incomplete | Evaluate whether findings change the next learning decision; filled output fields are not proof of usefulness |
| Revision/roadmap | Lists/plans/completion guards exist; full authentic list → scheduled recall → completed learning acceptance is open; two old proposals await user choice | Demonstrate a real recall journey. Do not approve dates or claim mastery automatically |
| Resources/theory | Library/ordered lessons/notes/recall exist; current audited account has no real saved resource/unit | Verify an actual learning session; imports, generic resource collections and automatic grading are future features |
| Development/GitHub | Commit/review adapter exists but the audited account has no selected repositories/imported commits | Real integration acceptance is absent; a full development-learning/IDE/project-test workflow is not built |
| Sheets/calendar/push | Optional integrations depend on permissions/configuration; outstanding Sheets work needs setup; physical reminder/push reliability is unverified | Make optional status explicit and allow use without these services; do not treat connection setup as an endless sync retry |
| Performance | Full-workspace generic loads and repeated reconstruction remain; no completed resource budget for the eventual host | Measure CPU, memory, query counts, transfer and active/idle work before claiming a lightweight stack or choosing a VM size |
| Source quality | Last complete source lint audit reported 73 errors/10 warnings; generated/scratch output also polluted the whole-tree lint run | Triage real issues and correct tooling scope. Neither a successful build nor deleting apparent unused code establishes a clean codebase |
| Release process | Many historical local changes/new files, no configured Git remote and no actual destination-Node/HTTPS deployment acceptance | Freeze a reproducible reviewed release; retain private source backup, repeatable checks and rollback rather than shipping an arbitrary working folder |

Current self-hosted email signup/verification/recovery code now passes isolated
SQL/app/mail transport checks. It remains inactive, with no real sender acceptance.
Those public flows are no longer a prerequisite for one-person release. The
personal deployment still needs a dependable administrative password-reset/key
recovery procedure, session revocation and device replacement/re-pairing.

## C. Product and delivery problems

1. **Scope expanded before a stable personal release was closed.** Tracking,
   landing redesign, public signup, infrastructure replacement and new database
   possibilities competed for effort. We need a fixed one-owner release boundary.
2. **Implementation and acceptance became conflated.** A route, passing fixture,
   package copied to disk or one completed worker tick was sometimes followed by
   more development before genuine device/unattended acceptance was closed.
3. **Too many operational details remain owner-visible.** Ports, running local
   processes, certificates, keys, extension versions, pairing and retry states
   have required repeated manual intervention. Setup must become a one-time
   guided operation with recoverable failures and clear connection health.
4. **Low-maintenance responsibility is not assigned to a running service.** There
   is no accepted hosted process/backup/patch/alert routine to take over from
   developer sessions. Self-hosting still requires those functions, even for one
   user; reducing user count does not remove operational maintenance.
5. **Design work lacks a bounded acceptance target.** The landing direction and
   Orby motion have not been accepted consistently. Daily-use accessibility and
   stability should pass first; public marketing polish must not block a personal
   app that works.
6. **Status is scattered across historical documents.** Older D1/R2/Sites,
   Supabase/Vercel, private-pilot and public-signup instructions coexist. Some old
   checkpoints describe different versions/ports. One current runbook and release
   checklist must supersede them explicitly.
7. **Cost constraints have not yet been matched to an actual host entitlement.**
   Free storage/compute/AI have separate conditions. No promise of permanent free
   availability or zero intervention is justified by a pricing label.
8. **Coverage expectations need to be explicit.** LC/browser editing, CF/native
   editing, generated advice, observed solve time and platform history have
   different coverage. The UI should show that difference without making the
   owner diagnose it through backend logs.

## D. Deferred work that must not masquerade as a release blocker

- Interactive first-sign-in walkthrough: requested, not implemented. Basic
  personal installation/pairing guidance is needed; the full public tour can wait.
- Orby interviewer mode: not implemented; explicitly late scope.
- Further landing/3D redesign: incomplete acceptance; not required for private use.
- Public self-service launch, real email sender, self-hosted GitHub OAuth,
  self-service account deletion, broad account lifecycle/abuse/multi-user/load
  acceptance: separate public-launch work.
- Richer Codeforces rating filters/Gym coverage, course imports, named generic
  resource collections, automatic curriculum building/grading, deep development
  learning and optional IDE integration: later capability work.
- Streamed/barge-in voice and larger longitudinal coaching benchmarks: later
  enhancements; existing turn-based voice still needs its ordinary acceptance.

## Ready-for-owner exit criteria

The owner opens one stable HTTPS address, signs in, pairs each extension once,
solves a real problem and sees captured work on another device. Journals, replay,
editorials, notes, lists and roadmap completion remain available after refresh
and service restart. Offline delivery and duplicate retries preserve progress;
concurrent edits do not silently disappear. Background jobs finish with website
tabs and Codex closed; AI quota failures defer AI without preventing basic
tracking. A service restart is automatic and a stopped worker cannot remain
silently healthy. A current backup restores identity, records, files and keys.

The owner should only need to provide private account/host authorization once,
approve requested capture/AI permissions and reconnect a provider when its
credentials genuinely expire. Routine server start, manual editorial repair,
port selection and developer-driven sync should not be everyday tasks. Normal
external-service outages or quota limits still need honest status and recovery;
no architecture guarantees their disappearance.

References: [27 October full audit](project-audit-2026-10-27.md),
[current recovery evidence](self-hosted-recovery-checkpoint.md),
[self-hosted public-auth checkpoint](self-hosted-public-auth-checkpoint.md),
[current architecture and hosting research](personal-online-architecture.md),
[processing visibility](processing-status-checkpoint.md),
[extension update boundary](extension-development-checkpoint.md),
[editorial quality evidence](editorial-quality-checkpoint.md).

The project's read-only STE skill guided status/impact wording and separation of
observed failures, unverified acceptance and deferred capabilities. No skill file
was modified. This is not a security certification, new live job count or a
whole-product successful-device test.
