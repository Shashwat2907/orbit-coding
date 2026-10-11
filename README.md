# Orbit

A private personal coding workspace for Shashwat: daily agenda, combined roadmaps, editable learning history, sessions, evidence reviews, profile connections, universal search, and an expressive companion. One installable web app works across desktop, tablet, and phone.

## Source and setup

Project root: `/Users/shashwat/Documents/Codex/Progress-tracker project`.

Use Node 22.13 or later. Install with `npm run install:ci`. Import the supplied spreadsheet exports with `python3 scripts/import-roadmaps.py <web-export> <dsa-export>` before building; the personal seed is intentionally excluded from Git. The private deployment archive contains the imported seed as part of the initial application bundle. Subsequent learning records stay in private D1 and R2, outside Git.

Run `npm run dev` for the local preview. Local sign-in is a development fixture supplied by Sites, not production authentication. Generate schema migrations with `npm run db:generate`. Apply them locally using the Sites storage instructions and the generated `dist/server/wrangler.json`. Production deployment applies the committed migrations through Sites.

Validation: `node --experimental-strip-types --test tests/planning.test.ts tests/storage.test.ts tests/reconcile.test.ts tests/ai-queue.test.ts`, `node node_modules/typescript/bin/tsc --noEmit`, then the Sites `build-site.mjs` helper. The extension package is `public/orbit-extension.zip`; load its extracted directory in Arc’s Chromium extensions manager. Repackage after changing extension files.

## Connections

Profile contains encrypted credential setup. `CREDENTIAL_KEY` is a server-only 32-byte AES key; rotating it requires decrypting and resealing stored credentials first. Push uses server-only VAPID keys. These are stored through Sites runtime environment variables, never in the manifest or repository.

- LeetCode: public solved counts and up to 20 recent accepted submissions. This is an unofficial accessible endpoint; failure is surfaced. Failed attempts and source capture require the extension. Complete historical coverage is not promised.
- Codeforces: documented profile, ratings and latest 100 submissions. Optional API key and secret enable a signed own-account `includeSources` request. The account must actually permit it; absent sources remain unknown. Requests respect the documented two-second spacing.
- GitHub: public repository metadata initially; a fine-grained read-only token enables authorized repository data. Select learning repositories in Profile, then refresh. The Orbit repository is excluded from learning evidence. Do not grant unnecessary write access. A private source remote under Shashwat2907 requires separate GitHub authentication and repository creation.
- Sheets: configure an OAuth client and an offline refresh token with spreadsheet access to the two existing files. The application preserves the supplied IDs and writes only mapped value cells. It reads current cells before each update, detects external changes, writes RAW values, and verifies readback. Date changes only enter the queue after proposal acceptance. The proposal also covers source timezone alignment; unexpected external timezones create a conflict. No source sheets have been changed during development without authorized credentials.
- iCloud: enter the account name and app-specific password, verify access, choose calendars, and refresh. CalDAV is read-only. Busy intervals reduce capacity; events and credentials are excluded from model context. Actual authenticated coverage remains unverified until connected.
- Gemini: provide a key from an unpaid project and acknowledge the provider policy. Model `gemini-3.5-flash-lite` is configurable server-side. Forty successful interactive requests per IST day is the app budget, separate from Google’s quotas. There is no paid-tier upgrade. Questions persist as queued analysis on failure. Representative C++ coaching quality must still be assessed with an authorized key.

Do not paste credentials into chat. Use the private connection setup or Sites environment configuration.

## Backend boundaries

`lib/domain` owns scheduling, learning comparisons, search indexing, and evidence interpretation. `lib/server` owns encrypted credentials, durable persistence, provider adapters, code snapshots, external synchronization, and notifications. API routes validate input and delegate to these modules. The D1 metadata revision is the transaction boundary: optimistic revision checks save progress and outbox jobs together. Stable IDs and provenance remain attached to imported records. Code lives in owner-prefixed R2 objects. Search uses independently owned indexed records.

The application persists independently owned, indexed records in D1, with a metadata revision controlling atomic progress and outbox updates. Legacy single-row data migrates once. Restoration validates the archive, rejects duplicate IDs/missing prerequisites/multiple timers, preserves current credentials, restores snapshots under the current owner, and rebuilds search and review indexes. Exports exclude credentials and device subscriptions. Server-side domain operations still hydrate the full owner history; this remaining boundary needs measurement and bounded queries before very large histories.

## Unattended updates

`POST /api/jobs` processes pending sheet jobs, checks LeetCode/Codeforces every 15 minutes and GitHub/calendar every 30 minutes, queued analysis, and due reminders. Signed-in owners can invoke it. A fresh Sites cloud task uses the native service-access credential and `X-Orbit-Service: 1` on the exact private Site origin. The Sites owner-only dispatch boundary is required; this route must not be exposed on a public or alternate Worker origin without adding separate service authentication. The routine saves records without publishing or accepting proposals. `GET /api/jobs` reads the durable run receipt; the diagnostic `?probe=1` checks public source access without importing diagnostic records into learning history.

See `docs/background-sync.md` for the invocation and verification contract. A saved schedule does not prove that sheets, notification delivery, iCloud, or extension sources work. Their authenticated acceptance checks are separately tracked in `docs/capabilities.md`.


## Revised architecture and verification

The initial aggregate has been replaced by 15 owned record collections plus a workspace metadata row and sync leases. Attempts have a unique provider identity and timeline/problem indexes; sessions have a database constraint permitting one active timer per owner. Transactional optimistic writes update only changed records and enqueue jobs with progress. Code and development diffs live in R2. A repository interface separates the domain from D1; Orbit’s phase-1 Postgres evidence schema is deployed to Supabase in Mumbai. The application still persists through D1/R2 while Auth, the repository adapter and data migration are implemented.

The page returns bounded recent history; `/api/history` provides cursor-based attempts and `/api/search` searches the saved index. Server domain operations still hydrate the full owned learning record. This is a remaining performance boundary to measure before very large histories; the 15,000-attempt SQLite fixture verifies independent rows and unchanged-history writes, not production throughput or unlimited scale.

`/api/sync` collects activity automatically while the workspace is open. `/api/jobs` is the private cloud writer for closed-page operation. A durable owner lease prevents overlapping runs; observations reconcile with newer edits. Hourly background collection and a daily 23:30 reminder-only task are saved and enabled. The deployed workers passed service-authenticated write/readback; their first scheduled occurrences and device delivery remain unverified. Sites rejected more frequent cloud scheduling. Platform source coverage and authentication are separate checks.

Development activity retains individual commits and R2 file snapshots. The Development tab reviews diffs, suggests a context by shared terms, and links evidence without automatically awarding mastery. Captured attempt code queues semantic reviews after AI connection/consent; free-tier quota and missing source remain visible constraints.

Design rationale: `docs/design-system.md`. Delivery revision: `docs/revised-delivery.md`. Run TypeScript, the planning/storage/reconciliation tests, and `scripts/verify-local.mjs` for local checks. The integration suite archives and restores the local preview workspace; do not run it against a production database.


## Current capture and database checkpoint — 10 October 2026

Supabase project: `gcduukmpipmgmzfbthfr` (Orbit, Shashwat organization, Mumbai). Applied migrations and generated database types are in `supabase/` and `db/supabase.types.ts`. Live SQL checks passed owner isolation, restricted writes, note conflicts and transactional analysis jobs; fixtures were rolled back. The security advisor is clear. This is a deployed database foundation, **not an application cutover**. See `docs/supabase-cutover.md` for the remaining work.

The current local extension archive is version 0.8.6. Unzip `public/orbit-extension.zip`, load that directory through the browser’s extension developer controls, and choose **Local preview** in its popup. Keep Orbit running at http://localhost:5173, sign in to the preview, then select **Pair with signed-in Orbit**. Enable editor replay separately if wanted. Never paste platform cookies or Supabase secrets into chat. The published target still runs an earlier build and cannot accept this editor protocol until a reviewed release is deployed.

Replay supports checkpoint/edit scrubbing and displays missing checkpoints explicitly. Automatic foreground editor activity is distinct from the deliberate focus timer. Five-second activity pulses use a 60-second idle threshold; overlapping device intervals do not inflate totals. Replay events expire after 90 days through the synchronization cleanup hook. Durable daily totals and submitted code remain separate. Backups include daily activity summaries; restoration rejects concurrent capture changes and commits totals with learning records. Detailed replay objects are excluded from the general archive.

Real signed-in LeetCode and Codeforces capture still needs verification. LeetCode uses an accessible submission-status endpoint and a supported Monaco editor; Codeforces requires an exact submission verdict row and complete editor source. Unsupported layouts, inaccessible editor APIs and overlarge source create a capture gap. Fixture checks establish protocol correctness, not platform coverage. Device pairing keeps queued records attached to their original owner and target; legacy unpaired captures need review rather than reassignment.

## Current local setup and capture — 10 October 2026

`npm run dev` now creates a persistent 32-byte local encryption key in ignored `.dev.vars`, with owner-only file permissions, if none exists. Existing keys are preserved; invalid keys fail rather than silently rotate. Back up this file securely with the private local database: encrypted connection credentials require the same key to be restored. Hosted runtime secrets still require separate setup. Never commit this file.

Gemini setup verifies the models actually accessible to the saved key and chooses an available supported Flash Lite text model. An explicit `GEMINI_MODEL` must be available. Real coaching was verified with a C++ integer-promotion question; this does not establish full coaching quality. Queued/background sync no longer makes a newly sent question fail solely because the workspace revision changed.

Run `npm run package:extension` after extension source changes. Extract the current archive, replace the files in the existing loaded extension directory, then reload that extension and refresh both Orbit and the coding platform tabs. Select Local preview and pair with the signed-in Orbit tab at the chosen localhost origin. The published website still runs an earlier build.

The extension now includes an on-page guide, exact LeetCode fetch submission/verdict pairing, and a bounded signed-in history importer (20 recent/current-problem attempts, up to five source snapshots). It checks that the platform account matches the paired handle. Real installed capture, signed-in query coverage and line navigation remain unverified. See `docs/sync-audit.md`; enabling an extension is not proof that data were acknowledged.

Current checks: `node --experimental-strip-types --test tests/*.test.*`, `npx tsc --noEmit`, and `npm run build`. Runtime storage remains D1/R2, with Supabase database foundations prepared separately.

### Extension v0.8.7: update and direct local pairing

1. Download `/orbit-extension.zip` from local Orbit, or use `public/orbit-extension.zip`. Extract it. Replace the files in the **existing loaded extension directory**; retain that directory so its browser extension identity stays stable. If Arc already loads this repository's `extension/` directory, its packaged scripts are already current.
2. Arc → Extensions → Manage Extensions. Find Orbit and click Reload. Its popup should show **v0.8.7**. If the failed-load dialog is still open, click **Retry** first. If the loaded directory changed, use Load unpacked for the newly extracted folder and remove/disable the old duplicate.
3. Refresh the LeetCode/Codeforces problem page. An already injected script becomes invalid when its extension is reloaded; refresh replaces it.
4. Keep local Orbit open once at the chosen localhost/127.0.0.1 origin. In the popup choose Local Orbit and **Pair with signed-in Orbit** if it is not already directly paired. Pairing lasts 30 days and is revocable in Orbit's extension setup. The website page can then close; the local backend must keep running.
5. Popup questions continue beside the editor. The guide loads a problem-specific saved conversation and re-reads source/caret/statement when you send a question. Missing context is labeled. Enable editor replay explicitly if desired.

Private published tab-free transport still requires its authenticated device API; it is not deployed here. Runtime storage is currently D1/R2, not Supabase/Postgres. Voice calls send completed spoken turns automatically, speak the reply with the browser voice, then resume listening. Recorded fallback turns are limited to 20 seconds and sent for transcription, not retained. Physical mic/transcription quality remains unverified.

Scoped companion verification: `node scripts/verify-companion-direct.mjs` against the local preview only. It uses the development auth fixture and a temporary device grant, makes two real AI requests in a clearly marked validation thread, and revokes only that device. It does not restore/overwrite the workspace or submit platform solutions.

Version 0.6.1 fixes the Arc load failure reported as “guide-assets/guide.js isn't UTF-8 encoded.” The previous minifier emitted a literal U+FFFF from KaTeX's lexer range. Chromium rejects Unicode noncharacters even when ordinary UTF-8 decoding succeeds. Extension bundles now use parser-based ASCII escaping; packaging checks every JavaScript file's Chromium-compatible encoding and syntax before creating the ZIP. No permissions or pairing rules changed.

Version 0.7 defaults calls to backend-transcribed recorded turns, avoiding the browser dictation network failure observed in Arc. The waveform measures microphone input; Orby's speaking mouth and gestures follow playback state and word-boundary cues (not exact phoneme lip sync). A pause sends the turn; transcription then coaching uses two AI requests, with the existing budget limits. Microphone permission is needed on the coding site. Interrupted playback releases listening; hangup cancels the call. Audio is not retained. Local Orbit's backend must remain running, but its browser tab can close after pairing. See [the current functionality audit](docs/functionality-audit-2026-10-11.md) for verified coverage and remaining work.

Version 0.8 adds a bottom-anchored composer, one scrollable transcript, older-message pagination, shell/content resize compensation, dock opening/closing motion and a rectangle over the measured editor row. Reduced motion retains the rectangle without flight; stale or missing geometry never produces an invented destination. Refresh existing coding pages after Reload so their content scripts match the installed version.

Open **Chats** in website navigation to search, reopen, rename or continue conversations saved from the website and extension. New chats have separate identities; canonical extension threads remain grouped by problem. Earlier messages load in bounded pages rather than relying on the workspace's last 100 messages. A continued chat labels the age of saved code context; open the extension on that problem to capture the current editor. Unsent drafts are kept while switching chats within the current page, and become durable messages only after sending.

Voice and dictation (0.8.3): the microphone icon fills an editable draft; the waveform icon starts a spoken call. Quiet input is detected with an adaptive threshold, native captions are optional, and recorded transcription continues if browser captions cannot connect. Without native captions, words appear after a pause. Click the microphone/Finish your turn to end a turn explicitly. Calls stop capture during playback and resume after the reply. Audio is transient; provider transcription has its own bounded daily allowance.


Natural spoken replies (0.8.4): website and coding-page calls now request a warm neural voice through the authenticated backend, using the existing securely saved Gemini key and coaching consent. Account model availability selects from a fixed set of models documented with a free tier; the current connection was verified with `gemini-3.8-flash-lite-tts` and the Sulafat voice. Speech instructions request connected phrases, relaxed pacing and natural emphasis. Spoken coaching uses short conversational prose, while the original written reply remains saved with its evidence/code. Speech preparation keeps Orby thinking; audible playback drives its speaking pose with measured audio amplitude.

A recorded call turn uses transcription, coaching and speech requests. The app now has separate daily allowances: 80 coaching requests, 80 transcriptions, 80 speech generations, and 30 background analyses. These are application guards, not provider quota guarantees. Earlier shared usage is retained as unclassified history and conservatively counts toward coaching until midnight in India; it is not erased or relabelled as known coaching. Background analyses and speech no longer consume coaching allowance. Provider quotas may be lower. No billing settings or paid upgrades are changed. If generation fails or reaches a limit, the call visibly uses the best available English device voice for that reply; device voice quality depends on installed voices. Audio and credentials are not saved in chats or extension storage. The provider receives the spoken reply after credential/identity redaction under the existing Gemini consent and policy. Generated audio is transient; interrupt/hangup abort playback and late audio cannot restart it. Local Orbit's backend must remain running, but no Orbit browser tab is needed after direct pairing.

Sources: [Gemini speech generation](https://ai.google.dev/gemini-api/docs/speech-generation) and [free-tier pricing](https://ai.google.dev/gemini-api/docs/pricing). Free quotas/data handling remain provider constraints, rather than a guarantee of unlimited inference.

## Personal journals and completion — 11 October 2026

Recent submissions and Tracker attempts open the full problem journal with that exact submission selected. The Insights section categorizes observed changes, links to their source, lets you keep a next step in notes, and adds recall practice to the revision queue without moving dates. Foreground solving time is automatic; historical timestamps alone cannot reconstruct active time.

Brute/Better/Optimal-candidate editorials draft automatically when captured source and free analysis capacity are available. Each includes intuition, C++ and a dry run; references remain unexecuted candidates. Use **My editorial → Edit editorial → Save editorial** to retain your own edition. Edits are stored per submission, reject stale versions, and survive background generation. Missing statements/constraints are disclosed and unsupported absolute optimality claims are suppressed in generated drafts.

To finish roadmap work, open its task and choose **Complete task**. Confirm its criteria and whether DSA work was independent or assisted. Current accepted submissions or linked commits attach automatically; work outside capture needs an explicit self-reported confirmation. Old accepts cannot satisfy a newly scheduled revision.

The newer company snapshot and its source/redistribution limits are documented in `docs/company-data.md`. Feature parity and actual product gaps are documented in `docs/market-comparison.md`. Profile access is at the bottom of the desktop sidebar and remains in mobile navigation.


Project design skills are read directly from `/Users/shashwat/vscode/Skills`; that folder must remain unchanged, including generated caches. See `docs/design-system.md` for the active porcelain/graphite direction and skill rationale.
