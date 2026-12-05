> Current scope — 1 November 2026: Google Sheets write-back has been removed at
> the owner's request. Imported roadmap/problems/progress remain. Editorial
> polishing is deferred. The dated sections below record historical checkpoints.

# Verification record — 9 October 2026

This build is a private review release, not a completed acceptance run.

| Capability | Evidence and remaining boundary |
| --- | --- |
| Planner and recovery | Local tests cover exams, actual free-window starts, prerequisites, continuation blocks, buffers, protected outcomes, approval and undo. |
| Durable records | Local D1/R2 integration passes. SQLite tests exercise 15,000 attempts, ownership, incremental writes, duplicate-provider rollback and stale-write/outbox safety. Production scale has not been benchmarked. |
| Cross-device synchronization | Shared server records, focus refresh, automatic collection and transactional writes are implemented. Real Mac/iPad/iPhone concurrency remains to be exercised. |
| Long history | Separate indexed records and cursor-based attempts are implemented. The UI response is bounded. Domain operations still hydrate the full owner record; large archive streaming and a provisioned Postgres adapter are follow-up work. |
| Platform observations | Automatic collector supports public CF history and LC recent accepted activity. Public LC coverage does not include every failed attempt or own source. No credentialed source coverage is claimed. |
| Extension | Original abstract companion, local queue, deduplication, background signed-in relay tab and requested coaching context are packaged. Actual platform page capture and Arc installation remain unverified. |
| Web development | Selected repositories produce retained commits and R2 file snapshots. Diff review, suggested context and confirmed task linkage are implemented. Repository access needs authorization/selection. |
| Sheets | Write-back retired on 1 November 2026. Existing imported learning records are preserved. |
| AI insights | Own-code review combines attempts, earlier source, reflections and coaching. Analysis remains queued without an authorized free key/consent. Real C++ quality evaluation remains incomplete. |
| Calendar and push | Read-only CalDAV and PWA push setup are implemented. iCloud login and delivery on installed iPhone/iPad apps are unverified. |
| UI and motion | New material system, working/supporting grid, themes, touch controls, live abstract character and reduced motion are implemented. Browser tooling was unavailable for this pass; responsive visual QA remains incomplete. |
| Closed-page jobs | Production service-authenticated POST and durable GET readback succeeded. Public LC/CF source access succeeded; GitHub returned 403 and requires retry/authenticated setup. The probe found zero initialized owner workspaces, so real learning updates are not yet demonstrated. Sites rejected a 15-minute cadence; hourly collection and a daily 23:30 reminder-only task are saved and enabled in Asia/Kolkata. Both private workers passed write/readback. First scheduled runs and real device delivery are still unverified. |

Private account credentials and original roadmap runtime data remain outside Git. The existing source spreadsheets have not been edited by this implementation pass.

## Recovery prototype update — 10 October

The approved recovery PRD supersedes earlier design/completion statements. The local UI now has an original procedural 3D Orby and unified command surface; extension v0.3 now shares the model, while independent installed capture verification remains pending. Personal difficulty/custom labels are stored separately, guarded against stale edits and mapped to the imported Past solves C column for pending mirroring. No actual company dataset has been imported. Profile identity and source lifetime counts are displayed alongside partial observed history.

Supabase clients and verified-owner paginated evidence reads are prepared and tested. Application routes still use D1/R2 and Sites authentication. Live migration, complete contests/history, automatic semantic analysis quality, independent extension pairing and actual device/Sheet/calendar/push verification remain incomplete. See recovery-validation.md for the precise evidence and recovery-prd.md for the next implementation sequence. No revised release has been published.

### 10 October — focused profile/companion refinement

The original procedural Orby model now runs in both the website and locally bundled MV3 v0.3 popup. Visual preview, greeting, idle rest and expand/collapse have been checked. This does not establish successful installed Arc submission capture or speech permission behavior. Both `localhost:5173` and `127.0.0.1:5173` are supported as explicit local relay surfaces; queued events keep their original owner/origin and are not reassigned. The published target remains the earlier deployment.

LeetCode's additional public fields were queried for the actual handle and then imported through the app: provider submission calendar and two attended contest-history entries are available. Its current ranking is null, both history entries report 0/4 solves and no rank (their raw ratings are labeled unverified and excluded from the trend), and its recent accepted-submission list is empty despite the lifetime total of 192 solves. These are separate data sources, not a complete code/attempt history. Codeforces returned 59 submissions with 37 distinct accepted problem identities and no rated contests; that response fits inside the 100-submission window. The profile uses a lower-bound label when that window could truncate history. Provider daily counts and overlapping captured/imported daily counts are merged by per-platform/day maximum, not sum; providers add across platforms. A provider-date vs Asia/Kolkata boundary difference can still remain and is explained in coverage. No acceptance-rate or mastery claim is inferred from incomplete history.

Runtime storage remains D1/R2 with Sites authentication. This pass does not activate Supabase/Postgres, deploy the site, enable company imports, connect Sheets/iCloud, or supply an AI credential. Coaching questions remain queued when the configured provider is unavailable.

## 10 October 2026 — latest local verification

Gemini encrypted setup and a real C++ response are verified with the owner's saved key. The single search/coaching input and phone slide were inspected. Extension v0.4 source is packaged with an on-page guide, signed-in bounded history and exact fetch submission pairing. Actual installed capture, source coverage, contest accuracy, line navigation and relay remain unverified; native Arc inspection was rejected by automatic approval review. See `sync-audit.md` for observed missing attempts, cadences and the next acceptance run. No pixel-vision capability is claimed. Supabase remains a separate foundation, not runtime storage.

## 11 October — current companion transport correction

This section supersedes the earlier requirement for a local background relay tab. V0.5 direct local pairing and cookie-free backend requests are implemented and verified with revocation and a real multi-turn Gemini response. The extension can deliver its queue while no website tab exists; the local backend must remain running. During this pass real LC Accepted records, submitted source and editor activity reached the local dashboard. Full LeetCode backfill, CF installed capture, contest accuracy, source coverage and actual cursor navigation are still not established.

Problem-specific saved conversations, current editor snapshots, bounded previous-snapshot edits, automatic help intent, queued-response refresh and website continuation are implemented. Native speech and an explicit backend recording fallback share a compact voice surface. Permission handling/disposal/late-result suppression have fixture checks; real microphone and language/identifier transcription quality remain acceptance work. The material palette and 3D states are shared across guide, popup and website; no measured smooth-frame guarantee is claimed.

Private cloud tab-free transport is **not deployed**. Supabase remains a separate foundation, not the active runtime. No hosting service credential is placed in the extension. The cloud device API, authenticated Postgres migration, unattended cloud jobs and cross-device/private-release gates remain open.

### Orby v0.6 verification boundary — 11 October

Packaged: morphing compact/answer/call guide; stronger thinking/speaking poses; safe Markdown/LaTeX; bounded new-answer reveal; inline line actions and visible-line flight; dropdown-free natural intent; automatic turn-based voice call; popup handoff; preserved direct local backend transport. Audio recognition/TTS is browser-provided; recorded fallback uses the configured Gemini connection. Missing mic/playback/provider access pauses visibly. This is not an always-listening duplex audio model or screenshot vision.

Verified locally: automated voice/memory/deduplication/source/geometry guard cases; real Gemini two-turn continuation and direct authenticated transport; desktop/phone UI bounds and rendered math. Preview does not establish capture, microphone quality or actual LeetCode/Codeforces editor geometry. Reload v0.6 and refresh problem pages to use it. Hosted no-tab transport, Supabase runtime migration, complete submission/contest coverage and broader PRD release gates remain outstanding.

### Current v0.7 status — 11 October

Calls default to backend recording/transcription after the observed Arc native-dictation network failure. A real synthetic audio/transcription/coaching/storage round-trip passed; physical microphone and audible playback are still unverified. Outer-shell morphing preserves text/renderer proportions, history/reply are exclusive, and curved guidance has a measured line marker. Website history renders the shared Markdown/math component. The updated [functionality audit](functionality-audit-2026-10-11.md) supersedes broad coverage statements: source/contest history remains partial; Sheets/iCloud are disconnected; GitHub needs repository selection; three failed analysis jobs have not yet demonstrated recovery; Supabase and private cloud transport are not active runtime/deployment.
