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
