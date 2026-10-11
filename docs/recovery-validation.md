# Recovery prototype validation — 10 October 2026

## Automated

- All 46 tests pass. Existing checks cover planning/recovery, record transactions, owner isolation, replay reconstruction/retention data, duplicate capture and queue acknowledgement. New checks cover imported-date/approved-time separation, exact free-interval splitting, protected absence/exam capacity, command overrides, personal-difficulty provenance/stale writes, verified Supabase ownership and bounded tied-timestamp pagination.
- TypeScript check passes.
- Production build passes. It reports a chunk above 500 kB; the 3D scene is lazy loaded, but device/network performance targets remain unmeasured. Framework dependency also logs a deprecated Three.Clock usage. No performance acceptance is inferred from these checks.
- Patch whitespace check passes. No browser-native prompt/confirm remains in components.

## Browser evidence

Local imported workspace, in-app Chromium browser. Desktop 1440×1000, tablet 1024×900 and phone 390×844.

- Command surface mounts one actual Three.js canvas and renders the original Orby model. A natural question selects Ask; /find selects search and opens the exact problem record. No coaching test message was sent to a model.
- The daily agenda distinguishes available capacity and unallocated dated tasks; existing paused session remains paused. A dated task is not displayed at an invented time.
- All tasks opens its own searchable, bounded dialog. The Dashboard does not expand a 739-task inline list.
- Phone task inspector and command surface measure exactly 390×844; document width is 390 with modal open. An older wide-dialog constraint was found and corrected. Desktop and tablet have no horizontal page overflow.
- Task notes typed for the dismissal check stayed in the draft after Close, with Keep editing/Discard choices. The temporary draft was discarded without saving. Unsent question guard also observed.
- Profile shows Shashwat, @Shashwat2907, all three handles and distinct provider icons. Current fetched LeetCode response reports 192 lifetime solves (95 Easy/90 Medium/7 Hard). This differs intentionally from partial captured history. Codeforces is unrated with zero reported rating-history contests; complete contest backfill is not established.
- Source link, difficulty selector/custom-label UI and missing-company import state are present in the journal. Difficulty persistence/conflicts are tested at the domain/repository level; real authorized Sheet readback remains required.

Screenshots are local ignored artifacts in outputs/recovery-preview. The user can review the live localhost preview. Tests did not resume or finish the existing session, approve a schedule, submit to coding accounts, migrate an owner or deploy this revision.

## Still required

Dark-theme visual acceptance, real iPad/iPhone Safari and installed-app behavior, real speech input, keyboard/Back with dirty records, focus restoration after every route/overlay, measured INP/CLS/LCP and low-power graphics, real credentialed platform capture, authoritative Postgres runtime, provider completeness/contests, company importer, end-to-end code/coaching analysis, sheet formula/format preservation, calendar, push, retention jobs, full-object restoration and private deployment rollback. Prepared Supabase utilities and fixture tests do not satisfy these live requirements.

## Focused refinement checks — 10 October 2026

- 55 automated tests pass; TypeScript and production build pass. The graphics bundle-size warning remains; the website scene is lazy-loaded and the extension uses a local bundle.
- Actual profile imports show LeetCode 192 lifetime solves (95 easy, 90 medium, 7 hard), two attended history records (0/4, unavailable rank, unverified source ratings excluded from trends), and public daily calendar; Codeforces 37 distinct accepted identities from 59 returned submissions, unrated and zero rated contests.
- Combined/profile filters operate independently. Codeforces activity reports 59 recorded submissions, 19 active days and a 4-day observed streak; combined activity reports 518 recorded submissions, 108 active days and a 46-day observed streak in the displayed rolling year at verification time. These values can change on future sync.
- Phone page width equals viewport width (390), including the 350px ledger; the heatmap scroll stays within its own container. Mobile command and attempt surfaces are 390×844 with the slide transition and Back action. An unsent QA question displayed the Keep writing / Discard guard and was not submitted.
- Website and extension each mount one shared-model canvas while open; a touch greeting exposes the `greeting` state. The extension preview later settled to `resting`; its capture and relay controls are disabled outside an installed extension. Settings expand/collapse visibly, with replay and workspace controls in the expanded view. The built ZIP is v0.3.0, includes its popup entry, supports both local origins, and has no `eval`/`new Function` in the bundled entry.
- No successful real AI response or installed-platform capture is asserted. Main-app native Back draft protection, installed iOS/PWA behavior and device frame-time measurements remain unverified.

## 10 October 2026 — search/coaching/capture revision

65 automated tests pass. TypeScript check and production build pass after validating integration readiness responses. Reverse-order historical code enrichment now establishes adjacent source comparisons without duplicating attempts/jobs. Local credentials persist with owner-only permissions; malformed keys do not silently rotate. Command tests distinguish exact record matches, failed searches, pending searches and verified-empty searches. Network capture fixtures preserve the platform response and pair exact request source to final verdict.

Real private UI verification: encryption ready, key saved, model access verified, C++ integer-promotion response received and saved. Desktop dark/light command inspected; phone 390×844 settles at x=0, y=0, width=390, height=844; document width=390. Viewport override restored. On-page guide inspected in an explicitly labelled visual preview with capture/sync/AI disabled. No actual platform submissions were triggered. Real installed extension capture, line navigation and device frame timing remain open.

Long-source coaching tests preserve the caret neighbourhood with original line numbers and label visible-only excerpts as incomplete. Extension package generation excludes public-directory copying, preventing recursive archives; v0.4 contains all manifest scripts and no eval calls.

## 11 October — Orby and direct local transport

- Real backend validation: temporary paired device, Bearer-only requests (no owner cookie/tab relay), wrong signature and mismatched extension rejected, real Gemini two-turn recall, duplicate request produced the same reply, four persisted thread messages, malformed empty audio rejected, only the QA device revoked and subsequently denied.
- Development transport: narrow loopback/device-route adapter carries extension origin through Vinext/Cloudflare headers. Normal coach/pair routes, foreign websites and non-loopback hosts retain origin checks; spoofed forwarding headers are removed. Chrome extension device origin is checked against signed claims and the owner's revocable device registry.
- New fixture coverage: thread isolation/native model roles, intent/negative solution phrasing, numbered source edits and truncation, device signature/expiry/audience/origin, zero-website-tab capture acknowledgement, interim/final transcription separation, browser dictation errors, microphone release and discarded late transcription.
- Browser observation: actual 11 October LC Accepted records arrived for Longest Resilient Subarray I and Sum of Squares of Special Elements. The first retained submitted C++ with runtime/memory; observed editing time appeared. This is positive evidence for that installed path, not complete history/CF/contest coverage. No agent-created platform submission was used.
- Visual inspection: website desktop/390×844 command surface; guide thinking/listening/voice-mode previews. Preview state controls are excluded from real platform pages and do not activate the microphone or call AI. Proof artifacts remain in ignored outputs/companion-repair.
- Final local checks: 76 automated tests, TypeScript and production build pass. Packaged MV3 v0.5.0 has all declared scripts and no eval/new-Function constructs.

Remaining: physical microphone/transcription quality and sustained frame-rate measurements; full authentic source/history/contest coverage and real CF capture; pointer/caret navigation; company dataset; verified Postgres runtime migration; cloud device authentication/no-tab deployment; sheets/calendar/push and cross-device/private release acceptance. The prior native Arc approval rejection prevents extension-manager inspection; direct backend/captured-record evidence is reported separately.

A final real C++ follow-up check passed: an explicitly labeled QA thread changed a bounded-sum accumulator from `long long` to `int`; the next turn omitted the statement. Orby reused the earlier captured constraints and identified overflow risk. Opening the first message's saved record returned all four thread messages and the latest `int` snapshot. Preflight CORS passed and an unrelated `/api/coach` request from a foreign web origin still returned 403. This is one representative case, not a broad C++ coaching-quality evaluation.

## 11 October — Orby v0.6 interaction milestone

- 92 automated tests pass. New meaningful cases cover Markdown/math with raw-HTML/unsafe-link rejection, code fences and malformed equations, automatic voice turns, duplicate/echo prevention, failed provider requests, hangup/interruption with late callbacks, confirmation recovery, native silence finalization and editor geometry/stale-source guards. Existing owner/deduplication/planning/import/zero-website-tab queue tests remain green.
- TypeScript and production build pass. MV3 v0.6 ZIP includes every manifest script, local KaTeX fonts and dependency notices, no eval/new-Function constructs, unchanged browser permissions, and no runtime credentials/data. Added accessible font resources expose only packaged font assets on supported coding sites.
- Real local authenticated device checks passed again: two-turn Gemini memory, idempotent reply, persisted thread, exact origin/signature rejection and grant revocation, with no website relay/cookie in device requests. An additional synthetic-context voice-greeting check received a brief acknowledgment without a code audit or false microphone-quality claim. Temporary QA grants were revoked; no platform solves/timers were fabricated or changed.
- IAB observation: compact entry; expanded safely formatted answer with inline line control and rendered inequality; call layout with microphone disabled in preview; successful font loading; no preview console errors. At 390×844 the guide bounds were x=12, width=366, bottom=832 with document width 390. The website command slide was x=0, y=0, width=390, height=844 and correctly routed an unsent natural debugging question without a dropdown. Test draft cleared; viewport reset.
- The visual guide uses explicit preview controls, synthetic example text and no AI/microphone/capture/sync. It is not live platform verification. Physical microphone/transcription/playback quality, installed v0.6 line flight, sustained frame times, Safari installed-app behavior and complete submission/contest coverage remain open. Current local direct transport needs the backend process running. No deployment, source-sheet/calendar changes, schedule approval or Supabase runtime cutover occurred.

## 11 October — v0.7 repair

99 tests, TypeScript and production build pass. New tests cover resumed/sampled recording, natural-pause submission, exact curved-travel endpoints and rejection of malformed insight objects. Chromium-compatible script syntax/encoding and ZIP checks remain mandatory.

Real synthetic WAV transcription and direct authenticated coaching saved a two-message thread; the temporary grant was revoked. No physical microphone or platform practice was involved. Preview at desktop, 768×1024, 390×844 and 390×480 showed usable call controls and bounded panels. A 120-frame character sample returned median 8.3 ms/p95 8.9 ms/no gaps above 33 ms on this Mac. Browser evaluation cannot provide arbitrary frame sampling; this diagnostic comes from the authored renderer's preview-only report. Native Arc reload/control remains unavailable after the earlier automatic approval rejection.

The capability audit records actual partial captures, disconnected Sheets/iCloud, unselected GitHub repos, three failed analysis jobs awaiting budget/backoff recovery and the inactive Supabase runtime. Updated source constrains finding output; real failed-job recovery and broader coaching quality are not claimed.
