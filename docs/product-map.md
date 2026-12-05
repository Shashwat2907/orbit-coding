# Orbit DSA companion · product specification

Decision draft for approval, 5 December 2026. This is the delivery plan for the team. The learner has no roadmap to complete. The deployed November design is the starting point. The [release review](orbit-review-2026-12-05.md) records known discrepancies. The [archived personal release map](personal-release-map-2026-11.md) preserves the earlier priorities.

## What a good session feels like

A learner opens a LeetCode or Codeforces problem of their own choosing and works as usual. Orbit saves the attempt and makes it easy to resume. Days later, when the learner has ten minutes, they can ask for one useful revisit. Orbit can explain why it picked that problem, give a small hint if asked, and remember whether the learner solved the next variation independently. Someone who only wants a journal can use Orbit that way indefinitely.

For example, after two attempts where the learner asked when to shrink a sliding window, Orbit could offer “Revisit this short window problem? You asked about moving the left pointer on these two attempts.” Opening the reason reveals the two dated examples. “I was checking syntax” corrects the interpretation. Later, an independent solution to a new variant is evidence that the idea carried over. A repeated accepted submission on the same problem tells us less. This is an illustrative flow, not a finding about the owner.

**Success measure.** Among learners who choose practice suggestions, measure independent recall after a delay and improvement on a different problem using the same idea. Report the sample size, elapsed time and help used. For contests, compare multiple comparable opportunities. Early on, show the underlying attempts and what is still unknown. App opens, chat volume and time spent are poor substitutes for improvement.

## Scope decisions

| Keep and strengthen | Retire from the learner experience | Build in order |
| --- | --- | --- |
| Existing accounts, Chrome capture, LeetCode and Codeforces history, Tracker and journal, notes, revision lists, contest records, export and recovery | Development workspace, coding-project tasks and coaching, commit activity as a learning signal, academic and general productivity planning, compulsory day plans, fixed roadmaps and Google Sheets writeback | Dependable capture, optional revision, explainable guidance, contest debrief, private Orby assessment, then interview and collaboration |
| Selected GitHub projects as optional showcase links on the profile | Repository polling or access tokens just to display a project link | User-selected project title, URL and optional description |
| One-time sheet or CSV import, if the learner wants a pool of problems | Scheduled sheet sync, inferred mastery from checked boxes, assigned sheet order | Import preview, source labels, deduplication, reversible list membership |
| Existing optional editorial generation and saved editorials, notes, chats and replay | Editorial polish, additional browser work and voice tuning from the first release scope | Preserve access and compatibility. Budget existing generation separately from capture |
| Deployed light-mode design and the current task as the first action | New dashboard designs awaiting approval, duplicate prompts to ask Orby, a compulsory analytics feed | One suggestion at most on the practice surface, with deeper evidence available on demand |

**Where things live.** Practice opens the current problem or lets the learner choose one. Tracker holds the factual record and follows a problem into its journal. Contests holds results and optional upsolves. Progress holds revisions, skill evidence and the SWOT board. Orby has one conversation home with problem and contest threads. An extension or inline action opens that same thread with its context selected. A learner can find, resume, rename, forget or start a conversation there. These are responsibilities that can reuse existing pages. A visual redesign needs its own approval.

## What Orbit may learn

| Source and permission | Minimum useful data | Appropriate use and limits |
| --- | --- | --- |
| Linked platform or enabled capture on supported problem pages | Platform problem ID, submission ID when available, verdict, observed time, language, source of record, problem tags and difficulty when available | Reconstruct distinct attempts. Mark unavailable history, unknown duration, stale results and self-reports. A platform verdict supports an acceptance claim only |
| Optional journal and revision check-in | Learner-selected goal, mistake, hint use, confidence, review date, independent/assisted/skipped outcome | Schedule revisits and test calibration. An omitted answer is unknown. Pausing, dismissing or skipping a suggestion carries no penalty |
| Optional code and observed editor activity | A chosen code excerpt, or consented snapshot/replay linked to an attempt. Active intervals only while the relevant editor is observed | Explain a selected line, reconstruct a trace or inspect a mistake. Keep raw replay local by default in the proposed design. Never infer struggle from idle time or “no help” from silence |
| Contest import and optional reflection | Contest ID, format, duration, division/rating band when available, visible submissions, verdicts, timestamps, upsolve and learner's explanation | Compare like formats, separate in-contest solves from upsolves, mark missing standings or participation. A skipped problem alone cannot establish a skill gap |
| Private Orby conversation | Explicit question, selected context, hints actually shown, answer evidence and preferences the learner asks Orbit to remember | A hint being shown records exposure. Ask before saving a lasting interpretation. Let the learner inspect the source and edit, forget or disable personalization |
| Imported lists, GitHub showcase and shared rooms | Explicitly selected problem links, profile links, or room content | List membership gives practice choices. Showcase data supplies no skill signal. Room audio, screen and another person's answers stay outside the individual learning profile |

**Proposed privacy defaults.** Capture permission, cross-device sync, raw code/replay storage, and conversational memory have separate controls. Keep structured learning events locally first. Sync only enabled fields to the private account. Keep volunteered notes until deleted. Begin with a seven-day rolling limit for unpinned local replay, separate from saved attempts. Proposed defaults apply after reviewing compatibility with existing records. Show what lives on this device, what was synced and what a backup contains. Removing evidence invalidates the associated inference and queues deletion on other devices. Sign-out clears account-scoped caches on a shared device. Explain backup expiry separately from immediate deletion in the active workspace.

## How the companion adapts

1. **Observe.** Link a dated fact to its origin. Keep an attempt, a problem, a skill and a recall session as distinct records. Start cold with the learner's chosen problem or a manually saved revision. An imported list works before there is any history.
2. **Interpret cautiously.** Use a small, versioned catalog of skills and relationships. A problem can involve several skills. Allow a learner to correct the relevant one. Distinguish independent success, success after assistance, an unresolved attempt, and unknown assistance. Recency and independent evidence on distinct problems matter. Display conflicting observations.
3. **Offer a choice.** If invited, rank a due revisit, an unseen problem targeting a documented gap, or a post-contest upsolve. Respect time available, current goal, recent dismissals and difficulty preference. Explain each suggestion in one sentence with dated evidence. Offer snooze, dismiss, choose another and hide suggestions. No compulsory notifications.
4. **Test for learning.** On a revisit, ask an optional small question or record a fresh attempt. A new variant or a later unaided recall strengthens an inference. Preserve the previous evidence when the learner struggles again. Preview a changed revision date and allow overrides.
5. **Build the SWOT gradually.** Strength means repeated independent use across problems. A possible weakness needs a recurring, specific difficulty. An opportunity is an achievable next variation. A risk can be an old skill awaiting recall or a recurring contest pacing issue. Initially require evidence on at least two distinct occasions for a pattern and at least one delayed recall or new-problem transfer to label a strength. These are tunable release rules. Each entry carries dates, source links, confidence and a correction action. Empty quadrants can stay empty.

For a first revision rule, invite the learner to retry an assisted problem in a few days. After a successful independent recall, widen the interval. After two independent recalls, offer a different problem that uses the same reasoning with a changed constraint. Store the proposed date, reason and any override. Tune intervals against later recall rather than promising an optimal schedule up front.

A short observation is the default. A click reveals the attempts that support it. A deeper analysis is available when requested. Measure acceptance of suggestions separately from their learning value. Evaluate independence again on a held-out problem and record voluntary participation, to keep small, self-selected samples in perspective.

## One Orby, with personal context and a bounded role

**How a learner asks.** Let them type freely and optionally select a line of code, a step in their explanation, a failing example, or a moment on the board. Offer compact entry points such as “Trace this input,” “Why is this valid?”, “Check my reasoning” and “One hint.” Someone can ask “Why can I drop the leftmost item here? Walk through this array without giving me code.” Orby shows the problem and excerpt it understood. If two interpretations lead to different answers, it asks one clarifying question. They can change the explanation style or depth mid-thread.

**How an answer is assessed.** For supported problem families, define a rubric with the invariant or key idea, evidence required, valid alternative approaches, counterexamples and common misconceptions. Check a concrete trace or test case deterministically when possible. Use a semantic model to locate the learner's claim and propose a criterion-level assessment. Require a quote or selected step for each judgment. A keyword match is insufficient. On partial support, show what was understood and ask the smallest question that would resolve the uncertainty. Outside rubric coverage, allow exploration and self-review. Never promote a mastery claim on a model judgment alone.

**What makes it personal.** Retrieve the active problem, selected excerpt, relevant past attempts, prior hints and learner-approved memories. Show the few items used. Keep one durable preference, such as “trace a tiny input before giving pseudocode,” reusable across threads. A transient question such as “what does this symbol mean?” stays in the conversation unless the learner chooses to keep it. A private context selection travels with an Orby conversation across entry points. Starting a fresh thread clears its problem context. Corrections take precedence over older memories, and the original reference remains visible until forgotten. A shared room starts with a separate context.

**Local AI feasibility.** In-browser inference is technically feasible on compatible hardware. Reliable free-form DSA grading remains unproven for Orbit. Start with local semantic retrieval and a human-authored rubric, then test a small quantized instruction model. Qwen2.5-Coder-1.5B-Instruct is one candidate to benchmark, subject to a compatible converted build and acceptable memory use. Model size or coding scores alone say little about misconception detection. Offer a model download with its size, a device check and a delete option. Run inference off the UI thread. The low-resource path provides journals, revision, worked traces and rubric prompts. The core requires no personal provider key. Any later hosted option must name what leaves the device and ask permission. A backend still handles private account sync. [WebLLM](https://webllm.mlc.ai/) · [Qwen model card](https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct)

**AI release gate.** Compare rules alone, retrieval plus rubric, and retrieval plus a local model on at least 120 independently labeled answers. Hold out entire problems. Include paraphrases, alternate algorithms, confidently wrong answers with the right keywords, mixed-language answers, partially correct answers and cases where a follow-up is necessary. Two people review disagreements. Publish counts, denominators, coverage and false accepts. Proposed gate for an assisted judgment is at most 5% false accepts among independently judged incorrect answers and at least 60% coverage on the eligible set. Report uncertainty and subgroup failures. Keep unsupported topics in self-review. Measure model download, cold start, warm first response, total turn and peak memory on a named Mac and iPhone. Start with a warm first visible response target of two seconds at the 95th percentile on the chosen supported Mac. Enable each device tier only after measuring it.

## Neon and capture economics

The December review identified large reads for small questions, workspace-wide refresh after unrelated changes, and separate shell, journal and job refresh paths. Two real solves were reported complete but late. A 30-second visible-page refresh can explain part of a delay. It does not establish where those two solves spent their time. [Engineering review](orbit-review-2026-12-05.md) · [Capture investigation](capture-latency-checkpoint-2026-11-04.md)

Neon reports **33,364,357 transfer bytes and 1,760 active seconds** for the December billing period to the 5 December check. The earlier Orbit meter read about **34.65 MB** for 1–5 December and **2.01 GB** in November. Neon historical transfer for November was unavailable through the Free-plan usage endpoint. These are different meters. The earlier daily readings clustered near **6.8–7 MB** and coincided with morning background activity. This makes the scheduled job the first place to measure. It does not prove that all of those bytes came from that job. The main branch was about 54.5 MB logically. The 209.88 GB incident was measured at the old Supabase organization. [Orbit usage meter](usage-budget-checkpoint-2026-11-01.md) · [Supabase investigation](egress-investigation-2026-10-31.md)

Measure capture receipt, durable save and Tracker display independently. Batch immutable events behind a stable identity with acknowledgement, bounded retries, backoff and deduplication. Use a per-device cursor for changes. Prioritize small verdict events ahead of large optional replay uploads. Refresh the affected record on acknowledgement or tab return. Cap history backfill and recover expired cursors in pages. A scheduled run should first fetch a small list of due jobs and stop if empty. Load a proposal or analysis payload only for a job being processed. Measure bytes and duration by route/job for empty, typical and backlog cases, warm and cold. Keep capture and export available when optional jobs hit budget. Reconcile weekly with the provider and account separately for model downloads and future room relay traffic.

## Delivery checklist

Each phase ends with evidence of the stated outcome. Release working slices to the existing private site as they pass. Numbers below are proposed acceptance targets. A feature requiring user verification remains marked as such until it is observed.

### 0 · Establish a safe baseline and clean the repository

- [ ] Match the production deployment to source, retain the approved presentation, inventory routes, navigation, database record types, background jobs, exports and tests by feature. Mark each keep, retire, or shared dependency.
- [ ] Keep one active product specification. Archive earlier planning records with dates. Trace development and roadmap dependencies through [navigation](../components/WorkspaceApp.tsx), [stored records](../lib/server/store.ts) and [release packaging](../scripts/package-release.mjs). A developer build tool and a learner-facing development feature may share a word in their names.
- [ ] Verify an encrypted, independent backup by restoring to an isolated environment. Compare counts and representative journals and attachments. Document missing historical objects and where recovery material is kept. A private Git repository protects source, while account data needs its own recovery.
- [ ] Retire in reversible slices: hide obsolete entry points, stop associated writes and jobs, preserve an export/read path for past records, then remove unused readers, dependencies and duplicate tests after compatibility checks. Preserve applied migrations and private artifacts. No historical record deletion is implied by retiring a page.
- [ ] Exit when old links resolve usefully, existing accounts and DSA records survive, showcase links work without commit scanning, and each removal has an owner, verification and rollback. A fresh import must never recreate retired development tasks.

### 1 · Make practice dependable and measure its cost

- [ ] Start with Chrome, LeetCode and Codeforces. Reuse the existing capture queue and journal. Surface queued, saved and needs-attention states. Handle offline work, duplicate delivery, a browser restart, backfill racing a current solve and an edit to a note during background sync.
- [ ] Test one accepted submission arriving by two paths, repeated legitimate submissions to the same problem, and a provider record lacking a stable ID. Preserve ambiguity for review instead of silently merging distinct attempts.
- [ ] Measure connected, visible capture to Tracker. Initial target is p95 within five seconds after the extension observes the verdict. Report the platform observation delay separately. Test cold and warm runs with fixtures. Record one genuine Chrome solve when available. Its verification is explicitly deferred.
- [ ] Attribute scheduled transfer and compare bytes before and after bounded reads on the same fixtures. Track small acknowledgements separately from source/replay. Target an idle day without full-history reads. Establish a monthly forecast with headroom against Orbit's configured budget and the actual provider allowance before expanding background work.
- [ ] Exit when retries produce one durable record per attempt, the journal agrees with Tracker, the learner sees delivery status, concurrent notes survive and usage can be explained.

### 2 · Ship the first complete learning loop

- [ ] Resume a problem, save a correction, optionally add it to revision and choose a due item. Preview and accept a reschedule. Reuse existing review feedback and revision lists, with one shared rule for dates and assistance across all screens.
- [ ] Add an optional problem-pool import with preview, stable identity and an undo. Respect manual revision dates, deleted list membership, insufficient evidence and local time boundaries.
- [ ] Offer at most one evidence-backed practice choice at a time. Make “show why,” “later,” “different problem” and “hide suggestions” available. A learner who declines can return straight to their original problem.
- [ ] Exit when a learner can complete attempt → later recall → fresh variation, see the evidence change and correct the record. Verify the entire path without an LLM, cloud speech or planner. **This is the first release worth putting in another learner's hands.**

### 3 · Add contest guidance, gradual SWOT and one Orby home

- [ ] Distinguish official results, partial history, virtual contests and post-contest practice. For evidence-backed cases, offer one feasible upsolve and an optional post-contest reflection. Preserve the learner's own contest goal.
- [ ] Compute the first evidence-linked SWOT entries and serve one short observation on request. Prototype local retrieval of previous attempts and hints with existing coaching, chat and problem-journal records. Move existing Orby entry points onto the same thread identity.
- [ ] Support asking in the learner's own words, selecting an excerpt and correcting an interpretation. Provide memory inspection, deletion, scoped permissions and export. When another device is offline, show pending changes.
- [ ] Exit when a learner can trace a recommendation to specific attempts, change the evidence and see it update, resume a single thread from two entry points, and ask an unrelated question without it becoming a permanent weakness.

### 4 · Validate the flagship AI feature

- [ ] Begin with two problem families with different failure modes, such as sliding windows and tree recursion. Author the rubrics and counterexamples before selecting a model. Compare against the cheaper baselines and publish error examples.
- [ ] Implement only after the evaluation design is approved. Benchmark on real hardware, verify graceful interruption, accessibility and operation with network disabled after model download. Check network logs for unintended prompt/code upload.
- [ ] Exit when the grading and device gates above pass for each supported tier. Package a reproducible demo using synthetic history, a new problem, an alternate correct explanation, a wrong explanation and a justified abstention. Report the improvement attributable to the model. If the model adds no measurable value, ship retrieval and keep grading experimental.

### 5 · Practice interviews

- [ ] Start with a timed text mock. Orby asks for clarification, an approach, a trace and complexity, waits for the learner, then offers a rubric-based debrief linked to their answers. Allow pause, skip, finish and save one follow-up exercise.
- [ ] Add voice as a separately tested input/output option. Show microphone and recording state. Verify a genuinely local speech recognizer and local voice on each supported device before labeling the mode private. Provide interrupt, transcript correction, typed fallback and erase. Measure end-of-speech to first audible response including recognition, reasoning and synthesis. [Browser speech recognition](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API) · [Local speech voices](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService)
- [ ] Exit when evidence supports the debrief, a user can dispute it, an unassessed answer stays unknown, and microphone loss or an unavailable model still permits completing the interview.

### 6 · Collaborate on a single problem

- [ ] Start with an invite-only two-person room. Both people can talk, choose a screen/window/tab to share and draw on an embedded Excalidraw board. Provide mute, stop sharing, leave, invite expiry and an explicit choice to save the board. Keep the room useful without AI.
- [ ] Use WebRTC for media with signaling and TURN relay when a direct connection fails. Choose a board synchronization method that handles concurrent edits, reconnection and a late join. Measure media-relay bandwidth separately from Neon. Establish a limit before expanding group size. [Screen-sharing permissions](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia) · [WebRTC relay](https://webrtc.org/getting-started/turn-server) · [Excalidraw SDK](https://plus.excalidraw.com/docs/sdk)
- [ ] Add one optional shared Orby after the room works. Everyone consents to the room assistant. Send it only an explicitly shared question, selected board elements and the common problem context. An elected capable device can run local inference. Handle host departure by pausing and offering a new host. Personal memories and microphones stay private by default. Saving a takeaway into someone's private profile is that person's choice.
- [ ] Exit after testing two independent accounts, direct and relayed connections, denied capture, simultaneous drawing, reconnect, room closure and private-context isolation. Measure join time, voice latency, drawing convergence and first Orby response on a slower connection.

## Release decision

The next implementation proposal is one measured change in Phase 1 following the baseline and backup checks in Phase 0. Avoid a rewrite to begin this plan. Build on the existing [learning evidence](../lib/domain/learning-evidence.ts), [revision planning](../lib/domain/revision-planning.ts), [contest participation](../lib/domain/codeforces-participation.ts) and [chat library](../lib/domain/chat-library.ts). Record for each release the behavior promised, cases verified, transfer cost, known gaps, source commit and deployment. Review the next phase against real learner outcomes before committing to it.
