# Implementation progress — 9 October 2026

## 11 October 2026 — extension v0.6.1 installation repair

The user's Arc screenshot exposed a missed packaging requirement: KaTeX's lexer range contained a literal U+FFFF in the minified guide. The project bundle and Downloads copy had identical SHA-256 hashes, both passed ordinary UTF-8 decoding, and both failed Chromium's noncharacter rule. See [Chromium's UTF-8 validator](https://raw.githubusercontent.com/chromium/chromium/main/base/strings/string_util.cc) and [character restrictions](https://chromium.googlesource.com/chromium/src/+/refs/heads/main/base/strings/utf_string_conversion_utils.h).

Changed extension-only builds to pinned Terser with ASCII escaping, preserving literal/regex semantics. Added fatal byte decoding, Unicode noncharacter checks and JavaScript syntax checks for all 15 packaged scripts. Two regression tests include an actual bundled math renderer executed with Unicode text and equations. All 94 tests pass; ZIP integrity and extracted-byte equality pass. Updated only the four changed generated files in the user's existing Downloads/orbit-extension directory to 0.6.1, preserving directory identity. Native Arc load/retry remains user-operated because prior automatic approval review denied Arc control. Installed capture, voice quality and line-flight verification remain outstanding; no deployment or runtime-data changes occurred.

The private review release is available at https://shashwat-coding-workspace.vastbud.chatgpt.site. This is an implementation and review milestone; the real-account acceptance run remains open.

## Completed in the design and automation revision

- Replaced the blue card grid with a mineral-paper workspace, compact navigation, focused work surface, study-window timeline, deliberate themes, texture and restrained state transitions. Documented the design decisions in `design-system.md`.
- Replaced the robot with an original animated abstract SVG form shared by website and extension. Pointer response, listening, thinking and celebration states respect visibility and reduced motion. This is the abstract option, not a claimed 3D asset.
- Added development activity, retained commit/file snapshots, actual diff inspection, suggested task context and confirmed evidence linking.
- Replaced the single serialized database row with independent indexed record collections, ownership, version checks, transactional outbox writes and durable synchronization leases. Postgres is not provisioned.
- Added automatic provider collection, bounded client history, history pagination, persistent cross-section search, current-day rollover and automatically suggested recovery.
- Added simple timing/workload/readiness questions for revised proposals. Proposed capacity changes require acceptance, and undo checks subsequent learning conflicts.
- Search now opens exact saved coaching exchanges, sessions and older evidence rather than merely navigating to a section.
- Missing AI setup and free-quota waiting no longer consume network-failure retry limits; daily budgets resume on the next India day.
- Captured code queues semantic reviews using attempt differences, assistance, coaching and reflections. Tracking remains available without AI access or while quota is exhausted.

## Validation

TypeScript and 23 planning, storage, reconciliation and AI-wait tests pass. The storage fixture exercises 15,000 independent attempts; it is not a Cloudflare throughput benchmark. Local D1/R2 integration verifies timers, attempt deduplication, stored code, assistance, stale edits, outbox, queued coaching, exports and restoration. Recovery tests include non-overlapping clock times and buffer-first prerequisite ordering.

The native private deployment is verified separately from browser UI testing. Browser tooling failed during this pass and native Arc access was declined; visual review across actual devices remains incomplete. Both cloud writers passed private service-authenticated write/readback. Public LC/CF data were reachable; GitHub returned 403. Hourly collection and daily 23:30 reminder checking are saved and enabled in Asia/Kolkata. Their first scheduled runs and real notification delivery remain unverified; the probe found no initialized owner workspace.

## Remaining acceptance work

Connect the real external accounts through private Profile setup, select learning repositories/calendars, install the Arc extension, verify capture on supported platform pages, and verify device push. Exercise sheet preservation on the existing files and assess representative C++ coaching. Benchmark full-history server operations before very large histories; provision a Postgres adapter only if measurement and hosting choices justify migration.

Earlier source milestones: `76dd8ac` foundation; `4de54c8` redesigned private review build. The Sites workflow records the exact subsequent source commit for each deployed version.

## 10 October 2026 — problem journal and profile checkpoint

Implemented dedicated problem-history reads, submission source comparison, evidence categories, editable notes, recorded/inferred work periods, combined/platform profile heatmap, recent activity, and a separate searchable task browser. Added Motion section transitions, explicit modal centering/naming/focus return, in-page unsaved-note protection, and a viewport scroll reset when navigating. Phone and desktop journal layouts inspected; tablet page width checked against viewport. In-browser Close/Escape note guards and task browsing verified. API integration checks passed and restored the original local data. Existing domain/storage suite: 27 passing checks. PostgreSQL schema test passes user isolation, foreign-key ownership, idempotency, optimistic note writes and transactional analysis enqueueing. Production build passed; database cutover and editor capture still incomplete.

Supabase is connected; user chose the Shashwat organization and Mumbai. Its required cost lookup is unavailable, so no project has been created through this connector. No unrelated existing Supabase project has been changed. Detailed replay retention is 90 days.


## 10 October 2026 — automatic capture and live Postgres foundation

User created the authorized Orbit project `gcduukmpipmgmzfbthfr`; verified healthy in the Shashwat organization, Mumbai. Applied `learning_evidence` and `evidence_access_and_indexes`, with local filenames aligned to the actual migration history. Generated TypeScript types from the real schema. Revoked Supabase's default authenticated table writes before granting owned reads; privileged note mutation stays behind a private helper and authenticated invoker wrapper. Revoked unnecessary client execution grants on the platform's RLS event trigger without removing the trigger. Live rollback-only checks passed user isolation, restricted writes, atomic analysis outbox and stale-note rejection. Security advisors are clear; foreign-key index findings resolved. Unused-index notices are expected before real traffic and do not establish performance.

Implemented owned/idempotent editor ingestion, R2 checkpoints and deltas, out-of-order reconstruction, missing-event gaps, daily activity interval unions, 90-day replay cleanup, captured editing counts, and journal playback. Daily totals persist beyond replay retention. Activity summaries export and restore with learning records; restoration rejects a concurrent capture and preserves monotonically increasing existing day versions. Full replay objects are intentionally outside the general archive. Changed notes from another device reject a stale draft while keeping it locally editable.

Extension 0.2.0 adds explicit local/published targets, signed-in owner pairing, stable event IDs, bounded local queues, acknowledged-event reconciliation, optional editor replay, foreground timing and submission/period links. It no longer scans an arbitrary page verdict or treats partial visible editor text as submitted source. New observed problems enter Tracker with unknown metadata and no fabricated sheet row. Old submissions cannot claim a later revision task.

Validation: 40 domain/storage/Postgres/replay/extension-queue checks pass; TypeScript and production build pass. Local API integration passed exact replay, duplicate/conflicting IDs, owner mismatch, future-clock rejection, problem scoping, merged editing totals, note conflict, and learning backup restoration. Disposable fixtures were removed and original learning records restored. Phone replay inspected at 390×844: scrubber reaches exact changed source, page width 390 and dialog width/scroll width 372; viewport reset afterward. Real signed-in platform capture, unattended replay deletion, sheet mirroring and cross-device delivery remain unverified. The dev server remains running at localhost:5173.

Application storage remains D1/R2. Supabase Auth/identity mapping, planner/coaching/integration schemas, repository cutover, real-data import/rollback and background service authorization are next. Orby's cohesive interaction and the broader premium design revision remain outstanding. No revised website deployment or GitHub remote was created in this checkpoint.

## 10 October 2026 — approved recovery prototype (local)

The recovery PRD supersedes earlier completion/design claims. Added a coherent daily agenda that separates approved clock-time allocations from imported dates, a bounded separate all-task browser, a task inspector without manual evidence entry, isolated session clock, unchanged-revision refresh protection, and unified Find/Ask/Plan command surface with editable intent. Added an original procedural Three.js/R3F character, shared pose definitions and reduced-motion/visibility/failure fallback. Removed the repeated companion dock and browser-native prompt/confirm. Added real imported identity and LC/CF/GH marks, separate lifetime/observed metrics, custom personal difficulty with guarded mutation/history and mapped Sheet C mirroring, and company provenance rendering with explicit incomplete import state.

Typed Supabase clients and verified-owner/bounded evidence reads are prepared. They are not the application runtime. No account linking, personal data migration, source-sheet date change or release deployment was performed here. The extension still has the previous companion and relay architecture; its real capture and independent pairing remain open. Full contests, sourced company importer, evidence-action/correction recomputation, real AI quality, installed-device/calendar/push and runtime migration remain required.

Browser verification used the imported local workspace: desktop 1440×1000, phone 390×844; search/question intent override, problem link/difficulty controls, task draft protection and separate task browser observed. Phone inspector corrected to exactly 390×844 with page width 390. No timers were resumed/finished and no coding-platform submissions were made. Source code/type checks and automated checks are recorded in recovery-validation.md. The design is ready for user review, not declared accepted or performance-qualified.

## 10 October 2026 — profile, motion and shared Orby

Implemented the user's focused next pass: shared articulated Orby in the website and extension; refined materials and purposeful selection/press/detail motion; mobile full-screen sliding workspaces with Back/header-swipe; and a coding profile with independent solve, contest and activity platform filters. Added real LeetCode calendar and attended contest history to the existing sync adapter and retained Codeforces rated history/solve-count coverage. Profile now exposes provider problem range, separately scaled rating traces, contest timeline, rolling activity, month labels and recent records without fabricated missing statistics. Updated extension to v0.3 with progressive setup controls, contextual editable composer, capability-dependent dictation, visible queue state and both local origins. Extension context is bounded for the coach API and preserves an existing draft. Closed attempt URLs no longer reopen on refresh.

Validation: TypeScript check and production build pass; 55 automated tests pass, including source overlap, contest attendance/missing rank/zero solves, rolling streak boundaries, bounded rig motion, reduced-motion states and existing owner-scoped queue failure cases. MV3 package verified to contain the locally bundled popup/model with no unsafe eval. Browser layout checks cover 1440×1000, 1024×900 and 390×844, platform filter independence, actual provider refresh, native focus/draft guards, mobile slide sizing and website/extension greeting. Local visual extension preview explicitly disables browser-capture operations. No schedule approvals, source-sheet writes, fake submissions, deployment or database cutover were performed.

Still required: installed Arc/Chrome capture and relay verification using real authorized attempts; Safari/Home Screen/voice permission tests; slow-device/frame timing measurements; configured AI response quality; broader recovery PRD features and remaining integration/back-navigation work. Local screenshots are in ignored `outputs/profile-refinement`; code and the packaged extension are committed, personal runtime data is not.

## 10 October 2026 — single composer, secure coaching and capture repair (local)

Fixed the local encryption setup and preserved the generated key outside Git. The owner saved the Gemini key through private setup; actual accessible-model verification and a real C++ overflow response succeeded. New coaching requests now use stable IDs/latest workspace context instead of being rejected by unrelated synchronization revisions. Setup retains verification errors rather than closing silently.

Removed Find/Ask/Plan tabs and the large empty companion hero. A single input finds saved records and brings Orby out at its edge for questions. Failed lookup differs from missing records; typing does not invoke AI. Old conversations are collapsed. Removed repeated identity badges. Replaced diagonal textures with warm-paper/forest-graphite surface contrast, edge highlights and recessed controls. Removed whole-screen blur and full-card pointer repaint; reduced the character pixel ratio and resting render activity. Phone search was inspected at 390×844; settled dialog bounds equal the viewport with no horizontal overflow. Device FPS remains unmeasured.

Extension v0.4 includes the on-page shared companion guide, caret/source context, explicit line navigation, exact LeetCode fetch submit/verdict pairing and bounded signed-in history/profile capture with account matching. Source arrival order now repairs adjacent comparison baselines. Packaged source is ready; the installed extension is not verified. Native Arc access was rejected by automatic approval review. A local visual guide preview was inspected with capture/AI disabled. The real LeetCode page exposed five missing historical attempts, so full automatic coverage is expressly incomplete. Detailed status and acceptance sequence are in `sync-audit.md`.

Validation: 65 automated checks pass, including reverse historical source arrival, local key persistence/invalid-key refusal, command failure routing, accessible-model selection and exact submission response pairing. TypeScript and production build checks are recorded in recovery-validation.md. No fake platform submissions, deployment, source-sheet writes, date approvals or Supabase cutover occurred. Screenshots are ignored under `outputs/search-refinement`.

## 11 October 2026 — companion memory and direct local device transport

Repaired the extension/backend path before another reload request. V0.5 uses a revocable 30-day, extension/origin-bound bearer grant held in extension storage. After one signed-in pairing, the local background worker sends captures, requests coaching and runs sync against the backend without creating an Orbit tab. Vinext's two development-origin guards previously blocked those requests before authentication; a loopback-only adapter now forwards the extension origin solely for authenticated device endpoints (and their preflight). Arbitrary headers are stripped; other routes retain their guards. Private hosted Sites still requires a separate authenticated device API and has not been deployed in this pass.

Coaching stores questions separately from problem statement/source/caret snapshots. Canonical problem threads supply chronological native model conversation turns, exclude unrelated/pending turns and include bounded, numbered source changes since the previous coached snapshot. The guide re-reads the editor on every question, retrieves saved history and refreshes pending responses. Saved problem conversations can be inspected and resumed from the website command bar with their latest retained snapshot, explicitly labeled as saved rather than live. Legacy questions whose original problem identity was lost are not retrospectively assigned invented context.

Automatic help distinguishes hints, debugging, reasoning, complexity, reviews and explicit solution requests. Full solutions still require confirmation. The original shared character supplies thinking/listening/rest/celebration states. Repeated audio-level updates no longer reset the extension renderer's animation frame clock. Voice mode collapses the journal; browser recognition provides interim/final text and an explicit 20-second recording fallback uses owner-authenticated backend transcription. Audio is transient, not retained in learning snapshots. Speech playback reads only the newly generated reply. Physical microphone, transcription quality, platform line navigation and measured frame performance remain unverified.

Real local API verification passed with a temporary, subsequently revoked device: no cookies/tab relay, origin/signature denial, real two-turn Gemini memory, request idempotency, four saved messages, empty audio rejection and grant revocation. It leaves clearly marked QA conversations, not fabricated solves. During browser inspection, the dashboard received two real LeetCode Accepted records for 11 October (Longest Resilient Subarray I and Sum of Squares of Special Elements); the first exposed its captured C++ source and runtime/memory. Editor activity also appeared. This verifies that observed capture path, not every provider/history/cursor capability. No practice submissions were created by the agent.

Desktop and 390×844 website command layouts were inspected. Guide visual-state previews are labeled and never perform capture, microphone recording or AI requests. Current test/build results and remaining release gates are recorded in recovery-validation.md. Sheets, timetable and approved dates were unchanged. Runtime remains D1/R2; Supabase/Postgres migration remains required by the approved PRD.

The final real C++ context test also passed: Orby recognized a narrowed accumulator and overflow risk after the editor changed, using previously captured problem constraints. Saved continuation returned the latest snapshot. This is one bounded case, not proof of general analysis quality. The website resting pose now continues its gentle animation for normal-motion users; reduced-motion and hidden-page behavior remain respected.

## 11 October 2026 — Orby v0.6 compact surface, math and automatic voice turns

Replaced the on-page journal/form-first layout with compact → thinking → answer → call states. A single character moves between composer/call/line guidance; the duplicate dock disappears while open. Answer typography now renders headings, lists, safe links, code and LaTeX. Only fresh replies animate in bounded word groups. Inline line references replace detached navigation buttons. Thinking and speaking are more distinct. Popup handoff controls use the same material/theme and no longer offer the old separate dictation flow.

Removed help dropdowns from website and guide. The backend retains natural-intent inference, canonical problem history, snapshot comparison and full-solution confirmation. Greetings/voice checks now explicitly request a short conversational response instead of an unsolicited submission audit. Shared call logic automatically sends after a speech pause, plays the new response aloud and resumes listening; recorded fallback has silence detection and a 20-second ceiling. Interrupt/hangup, microphone errors, quota/pending responses and confirmation pause/recovery are explicit. Audio is transient. This remains sequential browser recognition/TTS with a backend response, not realtime duplex audio.

Line guidance measures real visible editor geometry; missing/stale/offscreen positions are not invented. Source changes disable old guidance, and scrolling/resizing cancels a flight. Automatic guidance does not scroll or focus the editor; explicit navigation may reveal a line. Website math/call behavior uses the same shared modules. Direct owner-bound background transport and durable capture queue are preserved, with local Orbit's backend running and no website tab required after pairing.

Verification: automated suite, TypeScript, production build and ZIP checks recorded in recovery-validation.md. Real two-turn Gemini memory and direct device transport passed again with a temporary grant revoked afterward. Desktop/390×844 companion geometry, math/typography, compact/answer/call preview and website natural routing were inspected in IAB. Preview explicitly disables AI, mic and capture. Live microphone quality, installed v0.6 platform flight, sustained frame rate and complete provider capture/history coverage remain unverified. No publication, source-sheet writes, schedule approval, practice submissions or database cutover occurred.

## 11 October — Orby v0.7 call and movement repair

The user's Arc screenshot identified a browser-recognition network failure. Website and extension calls now default to backend-transcribed MediaRecorder turns, explicitly resume the audio analyser, detect sustained speech followed by silence and show measured mic levels. Playback start/boundary cues drive speaking emphasis; the shared model has an animated open mouth and listening hand/head pose. This is turn-based audio, not phoneme lip sync.

The guide clips destination-width content while its shell resizes. Mode changes move the same character between header/call slots; textarea growth, errors and disclosures share the sizing path. Latest reply and conversation are exclusive; details close during calls and empty history is hidden. Line guidance banks along a bounded curve, marks the measured line and lands within the editor. Reduced-motion, stale-source and automatic-scroll safeguards remain. Website history now renders shared Markdown/math.

Read-only owner audit confirmed 87 attempts and 13 source snapshots plus saved recent problem/source conversations. Three analysis jobs failed on array/object shape mismatch. Constrained provider JSON repairs the request; historical recovery remains budget/backoff bound and unverified. See functionality-audit-2026-10-11.md for the complete capability gaps.

99 tests, TypeScript, production build and Chromium-safe packaging pass. Synthetic speech was transcribed by Gemini, answered through direct device coaching and retained as two messages; the temporary device was revoked. Preview covers desktop/tablet/phone and a short viewport. One 120-frame character sample had median 8.3 ms, p95 8.9 ms and no >33 ms gaps on this Mac/IAB. This does not establish physical mic/playback quality or installed Arc/phone frame rate. No deployment, source-sheet writes, timetable approval, practice solves, timer changes or Postgres cutover occurred.

## 11 October — Orby v0.8 anchored conversations and chat library

Replaced the guide's latest-reply/history toggle layout with a fixed header, one scrollable transcript and a bottom composer. Saved turns open directly; earlier turns load by stable message cursor. Live updates preserve loaded older turns and reading position. Context details appear in the scroll area, never underneath the input. Width/height morphs compensate the destination-sized content on both axes, keeping the composer anchored throughout motion. Closing contracts back into the dock without first replacing the call layout. Popup entry also animates; reduced motion remains respected.

Line guidance outlines the actual measured writable row, including blank rows; current source mismatch and missing/offscreen geometry are rejected. Explicit navigation may reveal a row; automatic references do not scroll or focus the editor. The outline remains without companion flight under reduced motion. Missing geometry produces a useful status for explicit actions. Worker/guide version checks request a page refresh when versions differ.

Added owner-scoped Chats APIs and website navigation: searchable saved history, new independent chats, direct reopening, continuation with retained code context, editable titles with optimistic concurrency, and a separate mobile conversation view. The UI labels the age of stored context, preserves page-local unsent drafts and pending provider answers, and renders safe Markdown/math. Existing evidence links now continue into the saved Chats workspace. Runtime remains D1/R2; no Supabase migration or deployment occurred in this pass.

Read-only local verification returned 14 durable conversations, including 12 messages and source context for the user's Remove Duplicates thread. Anonymous reads/renames returned 401; missing rename targets returned 404; malformed offsets returned 400. Previewed desktop and 390×844 phone layouts, with no horizontal overflow and the phone composer above navigation. An authored preview measured 0.01px maximum composer drift over 55 frames during a morph. Those measurements are from the preview, not a physical Arc/iPhone performance guarantee. Actual microphone and installed Arc behavior still require reload and user-device verification; no new AI calls, practice solves, timers, source sheet edits or schedule approvals were performed.

Validation: 105 tests passed; TypeScript and production build passed; all 16 packaged extension scripts passed Chromium-compatible encoding and syntax validation. Updated the existing `/Users/shashwat/Downloads/orbit-extension` folder from 0.7.0 to 0.8.0 without changing its path. Browser reload is still required; updating files does not update content scripts in already-open pages. Website and extension preview screenshots are in the ignored `outputs/companion-v08` directory.

## 11 October 2026 — Standard conversation alignment (v0.8.1)

Orby replies now align left and user messages appear in right-aligned bubbles in saved Chats, the unified command/coaching window, saved conversation records and the extension. Message content remains left-aligned for readable prose, code and mathematics; long user messages wrap within responsive width limits. The existing transcript scrolling and bottom composer stay in place.

Validation: production build passed; extension packager validated all 16 scripts for Chromium-compatible UTF-8 and syntax. Browser checks confirmed real saved chat alignment and the packaged guide at desktop and 390px phone widths. No practice data or AI calls were created. Updated the existing Downloads/orbit-extension folder to 0.8.1; Arc Reload and a coding-page refresh remain required to activate it. Preview evidence is in ignored outputs/companion-v081.

## 11 October 2026 — Scroll rails, stable morphs and quieter voice input (v0.8.3)

Added custom theme-aware scrollbar thumbs/tracks throughout the website and shadow-root guide, preserving native scrolling and forced-colors support. The guide now has deliberate compact (280px) and expanded (600px desktop/640px phone) surfaces with a separate bounded call state. Opening/state changes use a 320ms eased morph; closing uses a 280ms contraction. Status-only updates retain the existing trajectory; late updates cannot interrupt closing. Inner text and the composer keep their proportions and bottom anchor. History labels and expanded state reflect the actual window mode.

Voice recording no longer depends on the former 0.015 RMS speech threshold. Quiet input uses float audio samples and a lower adaptive threshold, with an explicit stop path that still transcribes recorded speech. A second stop cannot complete an empty turn while the asynchronous recorder end/transcription is pending. Optional native captions supply live words; a caption-service network failure leaves recorded transcription running. Added a separate microphone dictation action to saved Chats, unified search/coaching and the guide. It fills an editable draft without submitting it; the waveform action starts a spoken call. Noise/silence markers from the provider are rejected before they can become coaching questions.

Validation: 108 existing/new regression tests passed, plus the new noise-marker and asynchronous recorder-stop tests (110 total); TypeScript and the final production build passed. All 16 packaged extension scripts passed encoding/syntax validation. Browser verification covered compact/expanded, close/reopen, scrollbar styles and 390px controls. The morph sample measured 0.01px composer drift over 55 frames. A real synthesized WAV sent to the configured backend returned the exact test sentence with HTTP 200; it used one free transcription request and created no coaching/practice record.

Updated the existing Downloads/orbit-extension folder to v0.8.3. Actual Arc microphone capture, native captions and speaker playback remain pending the user's Reload + coding-page refresh test; native Arc control is unavailable in this session. Do not treat unit tests, the visual preview or the backend WAV check as proof of that final device path. Screenshots are in ignored outputs/companion-v083.


## 11 October 2026 — Conversational neural speech and separated allowances (v0.8.4)

Website and guide calls now generate spoken replies through the existing authenticated Gemini backend. Available account models are selected from a fixed allowlist of documented free-tier speech models; current 3.8 uses the Interactions format, while available preview models use their documented GenerateContent format. Sulafat is the warm default, with connected phrases, natural emphasis and pauses requested separately from the transcript. Provider keys stay on the backend. Speech receives only the prepared reply after identity/credential redaction, never microphone recordings or the full coding context. Generated audio stays in memory and is not added to chat/extension storage.

Voice coaching asks for brief conversational prose, while saving the original written answer with code/evidence. Spoken formatting preserves paragraphs, replaces fenced code with a transcript handoff, pronounces common C++/complexity/math expressions, and bounds long readings at a phrase boundary. Orby remains thinking while audio is generated; speaking starts with actual playback and measured audio amplitude drives its mouth/emphasis. The shared player handles cancellation during generation/decoding/playback, interruption, restart and cleanup. Quota/generation failures visibly fall back once to the best available English device voice; they do not retry another model or enable billing. No changes to microphone consent or extension permissions.

The user reported both coaching/free-budget messages in the older build. The previous app guard counted transcription and coaching against one 40-request pool. It now separates coaching (80/day), transcription (80/day), speech (80/day), and background analysis (30/day). Old counts remain unclassified and conservatively consume coaching allowance until the India-time daily reset. Operation deltas and total usage merge across concurrent observations; stale requests from yesterday cannot overwrite today. These are app limits, not a claim of matching provider quotas or unlimited free inference. Provider 429 remains a distinct error; tracked work and saved text survive it. Calls already default to recorded backend transcription, without selecting a fallback mode.

Validation: 126 tests passed, TypeScript passed, and production build passed. Chromium-compatible packaging validated all 16 extension scripts. One generic live TTS request returned HTTP 200 from gemini-3.8-flash-lite-tts/Sulafat: 10.12 seconds, mono 24 kHz, 16-bit WAV. Anonymous speech requests returned 401 and invalid requests 400. The direct extension speech endpoint validated owner/origin/CORS with a temporary grant revoked afterward; that check used no AI generation. Browser playback of the existing sample reached Preparing → Speaking → Finished, emitted 203 audio-level samples, and successfully interrupted/restarted without additional provider requests. This verifies the shared player, not the user's physical Arc microphone or subjective voice preference. Generic sample/proof/test logs are in ignored outputs/voice-v084.

Updated the existing Downloads/orbit-extension folder to v0.8.4. Arc Reload plus a LeetCode refresh are required to activate new content scripts. No deployment, source-sheet writes, schedule approval, practice solves, timer changes or database cutover occurred.


## 11 October 2026 — Automatic learning records and tracker discovery (v0.8.5)

Tracker discovery now queries full saved problem/attempt collections rather than the dashboard’s recent 200 attempts. Owner-scoped reads return bounded pages with platform, accepted/unaccepted, revision, personal-difficulty, company, text and ordering filters. Latest accepted timestamps remain separate from the latest attempted verdict. Imported notes and self assessments survive the enrichment. The new browser keeps stable row placement and wraps filters on phone layouts; the existing mobile problem inspector remains a full-screen sheet.

Source reviews now store a structured per-attempt record: baseline/fix/pivot/refinement/unchanged/uncertain, categorized correctness/complexity/approach/implementation changes, supporting source quotations, concrete next actions, a recall prompt, evidence IDs, and three conceptual editorial approaches. Submitted and earlier approaches are distinguished from suggested alternatives. Missing statements/constraints invalidate global optimality claims; no full alternative code is automatically revealed. Reviewed editorial and source history are available inside the problem inspector. Acceptance remains distinct from independence and mastery. An old accepted submission cannot complete a later scheduled revision. Recovery preserves original dates until proposal acceptance; the dashboard surfaces learning checks, planned/assisted recall opportunities and unfinished work after normal study begins. No optional backlog is made compulsory.

Fixed the background three-way merge that previously skipped insights. New observations and source reviews now persist while concurrent user corrections and newer edits remain authoritative. Historical source arrivals invalidate a comparison with a superseded baseline. Explicit local-test attempt IDs and marked QA conversational turns are retained but excluded from personal learning reviews and tracker statistics; real conversation following a test turn remains available.

Company associations come from the MIT-licensed hxu296/leetcode-company-wise-problems-2022 dataset at commit 33f44cb62594b13f7b3e0ec12e8f811b40fddd0d. The catalog contains 1,263 slugs and 187 company names; 50 current workspace problems match. This is a historical May 2022 community snapshot, not current hiring frequency or verified premium data. Sources are pinned per company, unmatched questions explicitly say no matching association, and no company is invented for Codeforces. Attribution and the original MIT license are included in data/company-catalog.LICENSE and docs/company-data.md.

Foreground editor timing is automatic independently of optional replay. With replay off, only lightweight focus/submission events are sent, not code checkpoints. Network submission capture now attaches the matching observed editing period. Attempt summaries union captured intervals across tab reloads and pauses, stop at the relevant submission, separate effort since the preceding submission from cumulative effort since the previous acceptance, and preserve totals beyond raw replay expiration. Foreground active time and elapsed wall-clock window are separate; reading, idle time and uncaptured/offline thinking are never fabricated. Both remain labeled partial coverage. No manual timer is required. Exact historical solve times cannot be recovered.

Validation: 135 tests passed; TypeScript and production build passed; packaging validated 16 Chromium-compatible scripts. Tests cover overlapping interval deduplication, later revision boundaries, full-history latest-solved filtering, exact company identity/provenance, evidence-backed revision distinction, preserved user corrections, QA exclusion, and the network capture → verdict → editing-period association. Live local APIs returned owner-scoped records and 401 for anonymous reads. Ten real-source reviews and their matching insights were persisted at the verification point, with two analyses still queued. Existing observed editor events yielded 89 seconds for Sum of Squares of Special Elements and 1,528 seconds for Minimum Sum of Squared Difference, demonstrating multiple-period aggregation; these are observed active time, not guaranteed total solve times. Desktop and 390px phone layouts were checked; screenshots are in ignored outputs/tracking-v085.

Updated the existing Downloads/orbit-extension folder to v0.8.5 without changing pairing or permissions. Arc Reload and LeetCode/Codeforces page refresh activate the new capture script. Future real capture with replay disabled still needs verification in the user’s installed Arc after reload; unit simulation does not establish that device path. No new test solves, source-sheet writes, schedule approval, deployment, or database cutover occurred. Google Sheets remains not_connected, the combined initial schedule remains pending acceptance, and platform history/source coverage remains partial. Active runtime remains D1/R2; Supabase migration and broader release work remain separate unfinished milestones.

## 11 October 2026 — Actionable journals, personal C++ editorials and completion (v0.8.6)

Replaced all active website native selects with shared Base UI controls: themed menus, keyboard selection, selected states, search for long company lists, and portals inside the native inspector so focus remains usable. Profile moves to the bottom of the desktop sidebar; phone navigation preserves direct Profile access. Company pills expand deliberately instead of filling the entire inspector, and source limitations are available through a compact disclosure.

Recent Profile submissions and Tracker attempts now open the complete problem journal with the exact clicked attempt selected. Request guards prevent late reads reopening dismissed records, and selected-attempt timing/analysis never falls back to a different submission during loading. Insights expose categorized code changes, quoted evidence, concrete next steps, source inspection, note drafts and a revision-queue action that leaves dates unchanged. Existing deterministic Debugging/Efficiency/Coverage findings remain explicitly limited; verdicts alone are not semantic code improvements.

The automatic editorial schema now includes intuition, complete C++ implementations, walkthroughs and complexity for Brute/Better/Optimal candidates. Actual submitted and previous C++ are retained when an entry describes those sources; generated alternatives remain distinct. Missing statements/constraints are prominent, references are unexecuted, and unsupported absolute optimality sentences are suppressed in generated drafts. Existing 12 real source attempts have v2 editorials and completed analysis jobs. Earlier output formats get a bounded upgrade; rate limits remain queued without an automatic paid upgrade. The extension captures the matching visible statement alongside new submissions, and the backend tries the fixed public LeetCode statement endpoint with explicit failure limits.

Each submission has an independently editable Markdown/C++ editorial, optimistic version checks and an unsaved-edit guard. User editions survive automatic review replacements and background merges. UI verification edited and discarded a draft; no personal editorial or note was changed for testing. Roadmap inspectors expose Complete task, learning-criteria confirmation and independent/assisted DSA outcomes. Current accepted submissions and linked commits attach automatically; uncaptured outcomes require explicit self-reporting. Old acceptance cannot satisfy today's revision; missing/incomplete prerequisites block completion. Verification opened the prompt without completing actual user work.

Updated company associations to the maintainer's 12 July 2026 snapshot at snehasishroy/leetcode-companywise-interview-questions commit e095c259cfd036e3ddb6886e84d7075c2faac477: 3,398 canonical slugs and 656 company names. Imported display-text links are repaired only when both the published ID and title match, retaining the original cell. Canonical duplicates share a discovery row without deleting original records. Legacy real submissions without a problem record are registered automatically, restoring Codeforces attempt discovery. Readback showed 245 saved records, 237 distinct discovery problems, and 86 real observed attempts. The public source has no declared redistribution license; commercial dataset distribution remains a separate release requirement. No company associations or frequency are fabricated. See docs/company-data.md.

Market comparison covers official Codolio, NeetCode, Grind 75, WakaTime and an open-source spaced-repetition tracker. Common capabilities and missing platform breadth, public sharing, executable practice, revision scoring and production integrations are documented honestly in docs/market-comparison.md; Orbit does not claim full parity.

Validation: 142 tests passed, TypeScript passed, final production build passed, and all 16 extension scripts passed Chromium-compatible encoding/syntax validation. Browser checks covered searchable company selection, journal-local difficulty menus, an earlier Wrong Answer selected from Profile, insights/actions, editable/discardable editorial drafts, the completion prompt, desktop/820px tablet/390px phone layouts, no horizontal overflow and no browser errors. Anonymous tracker/journal reads returned 401. Screenshot evidence is in ignored outputs/tracking-v086. Build retains the existing large-client-chunk warning; device performance and generated-reference correctness are not proven by compilation.

Updated the existing /Users/shashwat/Downloads/orbit-extension folder to v0.8.6, preserving its path and pairing. Arc Reload and coding-page refresh remain required to activate new scripts and verify future statement capture on the actual device. No source-sheet writes, schedule approval, practice solves, task completion, deployment or Supabase cutover occurred. Runtime remains D1/R2; Sheets and iCloud remain not_connected, selected GitHub learning repositories remain empty, and platform history/source/contest coverage remains partial. Voice remains deferred at the user's request.


## 11 October — read-only attached skills and neutral palette (v0.8.7)

Located the user's VS Code-attached skills at /Users/shashwat/vscode/Skills and read better-ui, animate and ste plus applicable surface/motion recipes. Hash comparison of all 29 files before and after confirmed the folder remains unchanged. Project AGENTS.md records this read-only constraint and skill locations for subsequent work; no skills were installed, modified or copied into that folder.

Replaced the rejected olive/emerald reading surfaces with porcelain/neutral graphite, amber attention and violet development tones in the website, extension popup and on-page guide. Input boundaries now use a separate contrast token; the menu uses a documented 180 ms strong ease-out, trigger-origin transforms, gated hover and a gentle reduced-motion opacity fallback. Enabled action buttons compress to 0.96 over 150 ms, leaving frequent rows/tabs unscaled. Theme switching suppresses transitions during the color swap and follows live system appearance changes. PWA chrome uses the neutral dark tone.

Validation: TypeScript and final production build passed. Packaging validated all 16 extension scripts for UTF-8 and JavaScript syntax. Earlier tracking milestone's 142 tests passed; no new learning/backend logic was changed in this palette pass. Checked light/dark desktop menus and a 390px phone menu, with no horizontal overflow or browser errors. Phone menu search uses 16px text. Theme transition overrides are removed after the swap. Measured selected text/input token contrast is recorded in docs/design-system.md. Screenshots are in ignored outputs/tracking-v087. No claim of a full accessibility/motion audit or real-device frame-rate verification.

Updated the existing Downloads/orbit-extension folder to v0.8.7 without altering permissions or pairing. Arc Reload and refresh of coding pages are still needed to activate it. Voice stays deferred, full provider synchronization remains incomplete, and D1/R2 remains the active runtime pending Supabase cutover. This is a material/control refinement; the remaining product/companion acceptance gates remain open.

## 11 October — Chats reconstruction; one-feature review gate

Rebuilt the website's Chats layout as a single full-height workspace with a
compact history rail, readable transcript and fixed composer. Removed its
oversized heading/nested frame; isolated the new layout in app/chats.css.
Applied the attached better-ui, animate and STE skills directly; all 29 attached
skill files remain unchanged. Concrete decisions and limits are recorded in
docs/chats-checkpoint.md. AGENTS.md now records the user's one-feature-at-a-time
review gate.

Explicit QA threads are hidden before pagination by default, with a reversible
Show test chats control. The underlying messages remain unchanged. Reading,
math/code rendering, pending responses, draft restoration between threads,
saved context and title editing remain available. Phone history/thread panes
use a 240ms eased transform transition with hidden-pane focus isolation. Context
uses an accessible 200ms disclosure. Fixed selected-thread reopening, resized
latest-message positioning and duplicate earlier-page merging.

Validation: six focused chat-library tests and 77 wider TypeScript tests pass;
TypeScript and production build pass. Checked real 20-message history and
390px/820px/normal desktop layouts without horizontal overflow, fixed composer,
scrolling, latest-message action, thread draft restoration, test visibility,
context expansion and phone focus. Light and dark were inspected; a stale theme
write was rejected and succeeded after refresh/retry. No new coaching requests,
message-history edits, practice completions, source-sheet writes, extension
package changes, deployment or Supabase cutover occurred. Voice and real-device
frame-rate verification remain outside this checkpoint. User design review is
pending before the next feature.

## 12 October — UI rollback, then Dashboard tracking

The user rejected the phased UI polish; restored presentation to `a0e9784` in
`e6c74d9`, retaining the approved theme-save repair and owner data. Historical
polish reports are marked as reverted. Skills remain read-only.

The next authorized checkpoint is functional Dashboard tracking, preserving that
UI. Added complete owned daily activity/evidence reads, accepted-task review
selection, exact captured seconds, recovery mode protection, evidence-reuse
protection and accepted-state preservation while timing a review. Duplicate
accepted transitions no longer add a redundant task mirror job.

54 focused tests, typecheck and build pass. Actual saved 11 October activity
showed two submissions and 1m 39s of foreground editor time; the journal opened
from recent work. Desktop/tablet/phone and both themes checked. Runtime remains
D1/R2, with installed capture, Sheets, calendar and Postgres cutover still requiring
acceptance. No owner completions or schedule approvals were made for QA.
See `docs/dashboard-tracking-checkpoint.md` for exact scope and remaining boundaries.

## 12 October — problem evidence and motion repair

Fixed the reported Cover in Water evidence destination using corroborating owned
Codeforces submission metadata. Conflicting manual sources remain preserved and
are shown as warnings; unrelated LeetCode histories and problem-list counts exclude
them. Capture rejects a newly corroborated conflict before writing source/progress.

Repaired native overlay entry/exit transitions and restored scoped navigation,
calendar, journal and profile-filter movement after the user's reminder. Companion
motion preference now affects Orby only. Pointer search animates; keyboard search
is instant. Draft protection precedes dismissal. No palette/layout redesign or
skills changes. 60 focused tests, typecheck and build pass; changed backend files
lint clean, whole-project lint remains a baseline limitation. Local-preview frame
spacing samples show no gaps over 34ms; actual Arc/device GPU performance is not
verified. See `docs/links-and-motion-checkpoint.md` for proof and boundaries.


## 12 October — unused-code cleanup and active refresh performance

Removed 63 unreachable source files, three starter SVGs, 13 unused direct
dependencies and 186 dead CSS rules. Retained planned Supabase/connector support,
all routes, owner records, custom controls, KaTeX and the current animations.
Added reproducible conservative import/CSS audits; no skill files were changed.

Unchanged workspace polls now use an owned revision tag to avoid full snapshot
loads/parsing/renders. Refresh bursts coalesce with a trailing read for captures;
timeouts and stale-response guards remain. Cached date formatters and direct
profile-highlight transforms reduce synchronous/style work; root scrollbar space
prevents overlay layout movement.

173 tests, typecheck, build, focused lint and extension packaging pass. The import
audit and authored unused-variable lint have no findings; whole-project lint still
has 136 baseline errors and 12 warnings. Desktop/tablet/phone checks preserve the
restored UI. Motion samples are mixed, including one 175 ms phone task-browser
gap, so Arc/GPU smoothness remains unverified and deserves a dedicated next
performance checkpoint. No source-sheet writes, approvals, practice completions,
new coaching requests, deployment or database cutover occurred.
See `docs/code-cleanup-checkpoint.md` for decisions, proof and limitations.


## 12 October — measured Dashboard stutter repair

Located a 140–152 ms revision-queue calculation caused by repeated canonical URL
parsing inside nested scans. Indexed links/records once; representative output is
identical at 0.7–1.3 ms. Memoized the queue and unchanged Dashboard, with stable
actions updated after commit. Live Dashboard update samples fell from 182–223 ms
to roughly 2–4 ms.

Dialog entry now allows its initial surface to paint before the existing transition
and cancels preparation on unmount. Removed eager 3D preloading from ordinary
search; Orby still loads on demand and greets. Local, opt-in render/frame attribution
adds no telemetry or saved records.

182 tests, typecheck, production build, focused lint and unused audit pass. Desktop/
tablet/phone samples show no long animation frames and peak frame spacing of 9 ms
for the inspected task/search/journal entrances. Keyboard search and draft guards
were verified. Exact Arc/GPU and authenticated release-browser timing remain
unverified; user Arc feedback is pending. The normal preview is restored after an
inconclusive production-mode experiment. New owner progress was observed and
opened correctly; no QA progress, source-sheet edits, coaching requests, deployment
or database cutover occurred. A captured “APPROACH” title issue is recorded for a
separate identity check. See `docs/performance-checkpoint.md`.

## 12 October — Orby appearance and movement follow-up

The user reported continued stutter and identified Orby as the clearest case.
The earlier queue improvement remains verified; overall smoothness was not
accepted. Replaced the separate website 3D rendering layer with the existing
Three.js rig through one shared website/extension renderer. Shaders prepare
before drawing; the fallback cross-fades only after a rendered frame exists.
One clock survives state changes and pauses with hidden pages. Repeated updates
do not cancel pending frames. Geometry, expressions, lights, camera, website
tone mapping, pointer/greeting interactions and reduced-motion behavior remain.

Removed the unused React Three Fiber dependency, retained the restored UI and
expanded local diagnostics beyond overlay entrance. 186 tests, typecheck and
focused lint pass. Desktop/tablet/phone character samples are mostly around
8–9 ms; an isolated longer gap remains in the measured greeting window. These
are callback timings, not a proof of Arc GPU smoothness. User feedback remains
required before broadening scope. See `docs/orby-motion-checkpoint.md` for the
repair, verification and limits. No provider requests or learning writes in QA.

## 12 October — overflow and complete character framing

Fixed the compact sidebar profile rule collision, bounded the search/history
surface and kept its input sticky. Search now closes directly and retains its
unsent query per context until the workspace is reloaded; task/editorial guards
remain. Orby's camera fits its complete articulated silhouette to the canvas
aspect ratio. Shared extension framing is rebuilt in the package. Persistent,
locally anchored selection indicators prevent the initial origin jump in main
navigation and journal tabs. The time label now explains that it is partial
active-editor coverage rather than full solving/thinking time.

187 tests, typecheck, production build, new-source lint and unused audit pass.
Established components have unchanged baseline lint counts. Desktop/tablet/phone
checks and exact draft restoration pass; physical devices and installed extension
remain unverified. No coaching requests or learning/source-sheet changes in QA.
See `docs/overflow-framing-checkpoint.md` for behavior, timing rules and proof.

## 14 October — automatic problem context and separate activity measures

Shared canonical context prevents solution headings from becoming question names
and avoids stale statements during navigation. Matching metadata repairs observed
LeetCode titles while preserving originals and imported labels. Extension v0.8.8
adds automatic problem-work estimates separately from foreground editor activity
and elapsed time. Hidden/idle/account boundaries, accepted-solve boundaries and
five-second caps remain explicit. Replay-off timing no longer polls source code.
The additive local storage column preserves unknown old coverage. Journals refresh
without discarding drafts or blanking already loaded code; day-level Dashboard
activity retains its existing editor-only meaning.

208 tests, typecheck, production build, focused lint and extension packaging pass.
One existing journal hook lint issue remains; whole-codebase lint is not claimed
clean. Desktop/tablet/phone journal widths checked; real saved history keeps the
new metric unknown rather than inventing past reading time. Installed v0.8.8 and
a fresh real capture → learning confirmation journey still require acceptance.
No skill files, roadmap approvals, source-sheet writes, coaching requests, remote
migration or deployment were changed for this checkpoint. Runtime remains D1/R2.
See `docs/automatic-problem-tracking-checkpoint.md` for behavior and boundaries.

## 14 October — replay follows the selected submission

The user clarified that the failing “relay editor” is the journal Replay tab.
It opened a newer single snapshot instead of the solve's linked editing period.
Replay now defaults to the selected submission's recording, cuts at submission
time, keeps older retained linked periods selectable, and distinguishes timing-only
capture, single snapshots, missing checkpoints and unavailable recordings.
Actual local playback for Maximize Sum of Squares of Digits advances through
52 retained events with 37 readable source states; keyboard scrubbing works.

212 tests, typecheck, production build and unused-code audit pass. One existing
Replay hook-rule lint finding remains; former dependency warnings are removed.
Desktop/tablet/phone checks show no replay horizontal overflow. No owner practice,
coaching, source-sheet or deployment writes occurred for QA. The extension package
remains v0.8.8; this website fix does not require a reload. Editorial placeholder
code/grounding and voice auto-turn/speaking motion remain unfinished next checkpoints.
See `docs/replay-checkpoint.md` for evidence, skill decisions and limitations.

## 14 October — complete editorial references and bounded repairs

Added completeness/source checks, queued repair of incomplete old drafts,
one-attempt repair/refresh, correction feedback, stale-generation protection and
separate preservation of personal editions. Retry counts and provider quota waits
remain bounded. Live provider regeneration, explicitly approved by the user,
exposed semantic errors despite complete C++ output. General AI references remain
unverified; prompt changes alone are not reported as a correctness guarantee.

The latest recognised Maximize Sum of Squares of Digits baseline now uses a
reviewed local reference with complete C++ enumeration, a correct greedy variant,
the unchanged captured code, concrete traces and score/tie-breaking proof.
This deliberately narrow fallback works without an AI request. All three methods
compile and match the independent small-input oracle; linear methods also pass
large-output checks. It is not a universal offline editorials service.

234 tests, typecheck, production build, new-source lint and unused audit pass.
Desktop/tablet/phone editorial layouts checked; fixed the toolbar covering the
journal header and removed the inert preview Save action. Existing lint findings
remain. No skill files, practice completions, Sheets dates, remote migrations or
deployment were changed. Voice auto-turn/speaking motion is the next checkpoint.
See `docs/editorial-checkpoint.md` for scope, proof and provider limitations.

## 14 October — automatic voice turns and audio-driven feedback (v0.8.9)

Added an adaptive local recorded-turn endpoint with a 240 ms microphone baseline,
180 ms sustained-speech requirement and about 1.2 seconds of silence before send.
Native captions no longer end an actively spoken recorded turn. Audio sampling is
independent of painting. Missing audio meters expose manual finish; transient
recordings retain the existing 20-second cap.

Command, Chats and extension audio envelopes now update waveform/renderer directly,
without rerendering the entire chat for every sample. Orby's mouth follows actual
reply amplitude; device voice has bounded word-event cues. Removed arbitrary mouth
oscillation and looping speech ring. Call labels, optional finish and footer copy
now match automatic turn sending. Restored palette and unrelated features remain.

246 tests, typecheck and production build pass. New source lint and the unused audit
pass; legacy lint findings are compared rather than suppressed. Extension packaging
validates 18 scripts. Actual website components and guide layouts were checked in
isolated microphone/API-disabled fixtures at desktop, tablet and phone sizes. One
local renderer sample had 8.3 ms median, 9 ms p95 and no intervals over 33 ms.
Physical Arc microphone acceptance and subjective voice/motion quality remain to be
checked after reloading v0.8.9. Details and limits: docs/voice-checkpoint.md.

## 14 October — voice expression refinement and release audit (v0.8.10)

User confirmed automatic voice turns work in Arc, then requested a more expressive
mouth and less answer-to-audio delay. Replaced the expanding oval with separate
smiling lips and modest audio-linked head/hand movement. Added inference-free
catalog warmup and owner/key-scoped one-hour persistent model cache; removed the
saved-chat read from the critical audio-return path. Complete WAV generation still
introduces provider delay; chunked/live voice is not claimed.

253 tests, typecheck/build and extension packaging pass. Read-only live hosting
inspection finds production version 4 dated 9 October, one allowed account, hourly
sync disabled and evening check-in enabled. Supabase is healthy in Mumbai on
Postgres 17; its ten prepared evidence tables are empty. Current runtime remains
D1/R2. Profile shows disconnected Sheets/iCloud, zero selected GitHub repos,
partial platform/contest coverage and two invalid editorial jobs. This audit makes
no learning, schedule, deployment or database migration changes. The local API
correctly rejects an unsigned read with 401.

Recorded active/prepared technologies, verification boundaries, remaining feature
work, independent automation workflow and ordered release gates in
`docs/shipping-audit-2026-10-14.md`. The requested Supabase/auth/migration/worker
checkpoints should use Astra. Per-problem agent repairs and hosting-linked agent
schedules are not the final autonomous product architecture.


## 14 October — independent hosting foundation

User chose hosting independent of ChatGPT. Render/standard Node + Supabase is the
target. Added native Next build/start, isolated legacy runtime/identity/personal
seed adapters, private Supabase password sign-in/refresh/sign-out and exact account
allowlist. Native service rejects Sites header authorization. Current D1/R2 preview
and data stay active; no cloud deployment or migration was performed. See
`docs/independent-hosting-checkpoint.md` for validation and the ordered migration
then autonomous-worker checkpoints. Real account acceptance remains pending.

## 15 October — independent authentication checkpoint validation

Native and legacy production builds passed; all 257 tests passed. The isolated
HTTP provider fixture verifies login, refreshed cookies, logout, origin checks,
redirect safety and rejection of an unapproved account with forged metadata.
No real account, database migration or deployment is claimed. Sign-in verified
at desktop, tablet and phone sizes with 48px controls and no horizontal overflow;
proof is saved under `outputs/independent-auth`. Skills remained unchanged.

Next is the owned Postgres/private object adapter and migration dry run, including
clean-clone build portability; after that, the durable background worker. The
current preview still uses D1/R2. Independent authenticated business routes are
not ready for use until their storage adapter is implemented and verified.

## 15 October — completion-first priority and Postgres storage preparation

User explicitly prioritized functional completion over prolonged UI polish.
Updated project guidance and recorded Orby's opt-in interviewer mode as late work;
no interviewer functionality was implemented. Added a transactional Postgres
workspace repository, private schema candidate and tests for isolation, preserving
all collections/edits, atomic jobs, stale writes and bounded history. The read-only
source inventory passed on the local preview and found 1,020 object references;
object bytes and owner mapping remain unchecked. No live migration was performed.
The audit also found the separate Sheets seed dependency missed by the earlier
factory isolation claim; the hosting checkpoint now records that limitation.
See `docs/postgres-storage-checkpoint.md` for exact scope and remaining work.

## 15 October — private objects, replay and real source-file verification

Added the private Supabase object adapter with owner checks, immutable uploads,
read-back hashes, replay-only deletion and retry-safe migration copying. Added
Postgres replay/activity/lease preparation, including duplicate and out-of-order
capture handling, scoped reads, missing-file errors and 90-day cleanup that keeps
daily totals. Extracted the shared editor-event validator; legacy timing behavior
and tests remain intact. No UI changes or remote storage writes were made.

The read-only local object audit verified all 1,020 referenced files with zero
failures. The report contains private owner paths/hashes under ignored `work/`,
with owner-only permissions. This is source verification, not a frozen archive
or a verified target migration. All 274 tests, typecheck, focused lint, native and
legacy production builds pass. Supabase SDK behavior uses fixtures; remote bucket
acceptance, production connections, concurrent clients and identity mapping remain
unverified. Runtime routes still use the existing storage.

Next: finish remaining storage ports and connect the restricted production pool,
then verify full migration/recovery before switching runtime writes. Orphan object
cleanup and worker renewal/write fencing remain explicit follow-ups. Autonomous
sync/editorial jobs follow storage cutover; interviewer mode stays deferred.

## 15 October — native workspace, history, code and backup integration

Continued on Sol at the user's request. The shared workspace store, revision reads,
code snapshots/reads, bounded history route and backup export/restore now select
Postgres/private-object services in the standalone build. The legacy preview
keeps its existing D1/R2 authority. Added the pinned pg pool, same-client transaction
handling, restricted-role/TLS checks, timeouts, safe error messages and read-only
storage readiness command. Native snapshots preserve each source version by hash.

Activity restore now commits atomically with progress/jobs and rejects intervening
captures or new activity days. Capture/compaction and restore share the root lock;
future activity writers must follow it. Shared restore staging stays compatible
with the existing D1 implementation. Empty native setup can restore its own export.

All 282 tests, TypeScript, focused lint, whitespace checks and both production
builds pass. Local journey tests execute the actual store/backup/history modules,
restricted-role transaction queries and Postgres engine with in-memory objects.
The rebuilt HTTP authentication fixture also passes; no real account/provider was
used. The read-only setup check rejects missing configuration without leaking
secrets. The database/storage secrets are not configured locally; live TCP/TLS,
real concurrent clients and remote private-bucket requests remain unverified.

Remaining storage ports are explicit in `docs/native-storage-integration.md`:
journal/profile/tracker, editor replay/capture/delete/timing, leases, jobs and speech
cache. Personal provider/Sheets defaults and clean-checkout seed isolation also
remain. No live data, remote schema or deployment was changed this checkpoint.

## 15 October — remaining native route ports and account isolation

Tracker, journal, recent submission links and combined/platform profile reads now
use build-selected storage adapters. Native capture, replay periods/paging and
submission cutoffs, delete/tombstone cleanup, timing, leases, job receipts and
speech-model caching use owned Postgres/private objects. Existing legacy preview
behavior remains available. Deletion cleanup is durable and retryable; missing
files still produce visible errors. No UI redesign or remote schema/cutover changes occurred.

Platform requests now use each workspace's handles and own sealed credentials.
Native builds exclude global personal tokens and personal Sheets/seed fallbacks.
The existing connection window now accepts/validates platform usernames, preserves
saved keys and uses account-specific profile links. The scoped field fits desktop,
tablet and phone without horizontal overflow; no account changes were submitted.
Unmapped Sheets jobs safely await setup. A separate source copy builds without
private seed/secrets/local data, reusing installed dependencies. This is not a
fresh install, verified deployment or migration. Sheets mapping
migration and academic/timezone defaults remain account setup work.

All 300 tests, TypeScript, focused lint on new adapters/changed routes, both builds
and the rebuilt local authentication HTTP fixture pass. Provider/Sheets requests
use fixtures; production TCP/TLS, private bucket calls, real identity mapping and
concurrent clients remain unverified. The full migration, rollback and autonomous
worker checkpoints remain. Skills were read without modification.

## 15 October — independent worker and durable request recovery

Added the standalone Node worker build/entry, explicit pilot account scope,
disabled-by-default startup, durable schedule/backoff/status, safe operational
logs and shutdown. It has no Sites/Next/browser/agent dependency. Sync now saves
stages and guards provider-account changes. Renewable leases and in-transaction
token validation reject late results. AI jobs save claims/allowances before
inference; interactive coaching also reserves usage and checks request ownership.
Sheets/calendar/model calls support cancellation/timeouts; private storage has a
bounded request transport. User notes and editorial editions remain protected.

All 314 tests, TypeScript, focused lint, whitespace checks and worker/native/legacy
builds pass. The built worker process harness verifies termination after a saved
claim, expiry-driven recovery in a new process, full generated editorial/source/
user-edit retention, and no repeated inference after another restart. All external
transports in that harness are fixtures; real TCP/TLS, multi-client concurrency,
provider quality and deployed closed-tabs acceptance remain unverified. The
candidate schema still has eight tables, with a worker-status value now required.
No live worker, database migration, deployment or paid resource was enabled.
No UI redesign or skill-file changes were made. Migration/recovery rehearsal is
next; see `docs/background-worker-checkpoint.md` for operational limits.

## 15 October — private migration and native recovery rehearsal

Added a versioned private archive covering all 15 persisted collections, raw
versions/positions/timestamps, sealed/device metadata, replay/activity and referenced
file bytes. Unknown source/native columns and private-schema drift stop export;
live source or file changes invalidate incomplete archives. New private outputs
use owner-only permissions and verified hashes. The importer remaps recognized
object references, copies immutably, inserts atomically, accepts identical retries
and refuses newer progress or target leases. Native recovery exports also retain
runtime values, replay cleanup queues and deleted-episode tombstones. The local
schema candidate/replay writer now preserve problem URL/provider provenance.

The actual source revision-4204 archive includes 2,793 domain records, 966 replay
events, six activity days and 1,021 referenced files (475,099 bytes). All matched
in a network-disabled disposable PGlite import and identical retry. The one stored
credential decrypts with the original local encryption key without returning or
saving plaintext. Nine additional tests preserve new attempts, code, chats, notes,
editorial edits, replay and privacy tombstones through native backup/restore.

All 323 tests, TypeScript, focused lint, native/legacy/worker builds and the worker
restart process harness pass. No skills files, source learning records, UI design,
remote schema, buckets, Auth accounts, deployment or runtime write authority were
changed. Real TCP/TLS/storage/identity acceptance, per-owner Sheets mapping, final
writer pause, hosted recovery and cutover remain; the fixture Auth table is not
identity verification and native restore is not reverse migration into D1. See
`docs/migration-rehearsal-checkpoint.md` for commands and precise limits.


## 16 October — real account and restricted Supabase storage verified

The user verified their real account at the independent setup page. Fixed the
loopback-origin mismatch without relaxing credential POST protection. The setup
page verifies Auth without initializing a learning workspace. A separate private
`orbit_runtime` schema preserves existing `orbit_private` notes functions/grants;
three CLI-generated migrations are applied and local names match remote history.
All eight tables force owner-based row security. Cached owner lookups clear the
performance warnings. The restricted login has no elevated memberships/privileges;
its generated plaintext credential is confined to the private server env file.

Using the user-supplied Session pooler host, server key and root certificate, the
real TLS connection, two-client transaction isolation/lock release, owner-context
read/write/reassignment denial, private immutable object round trip, anonymous
download denial and cleanup all pass. No learning rows or objects remain in the
target. The worker stays off; the everyday preview still writes to D1/R2.

All 325 tests, types, focused lint, native/legacy/worker builds, isolated HTTP Auth
and worker restart checks pass. The revision-4204 source archive again matches in
a network-disabled local rehearsal using the new schema. Existing account refresh/
sign-out on the device, two real users, final paused-writer migration, Sheets mapping,
hosted recovery and deployment/closed-tabs acceptance remain. Leaked-password
protection is disabled (documented as a paid-plan feature); no plan was changed.
See `docs/live-supabase-checkpoint.md`. No skill files or UI design were changed.
