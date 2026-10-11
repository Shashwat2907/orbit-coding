# Capture and coaching audit — 10 October 2026

This report separates real observations from implemented protocols. It supersedes earlier broad statements about automatic coverage. The updated build is local; the published website has not been updated. Application storage is D1/R2; Supabase is not the active runtime.

| Capability | Implemented behavior | Verification and remaining gap |
| --- | --- | --- |
| Gemini coaching | Encrypted setup, actual accessible-model verification, stable request IDs, latest-context reads, queued failures | Real C++ integer overflow question returned a correct safe cast and persisted response with the owner's saved key. Broader hint quality, voice and quotas need acceptance tests. |
| LeetCode public profile | Solved counts, activity calendar, attended contest rows and recent accepted attempts | Public profile refresh observed. Missing ranks/zero results with no ranking evidence now display unavailable, not a claim of 0/4. Complete contest results remain unverified. |
| LeetCode signed-in history | Checks signed-in username against paired handle; queues 20 recent or current-problem attempts and at most five source snapshots | New v0.4 implementation only. Actual signed-in GraphQL coverage and acknowledged records are not yet verified. Older pages require a backfill feature. |
| New LeetCode attempts | Pairs the actual same-origin fetch submit request/source with returned submission ID and final check response; queues independently of DOM links | Protocol fixtures pass. Actual installed browser request coverage remains unverified; XHR is not instrumented. No fabricated test submissions were made. |
| Codeforces | Public latest 100 submissions/rated history; existing exact-row capture; optional own-source API access | Public history exists in the profile. Current account source access, installed capture and unrated/virtual contest coverage remain incomplete. |
| Code differences | Source enrichment deduplicates by platform ID and repairs adjacent comparisons when historical code arrives out of order; analysis jobs use captured evidence | Reverse-arrival fixture passes. Semantic pivot/revision judgments need real captured code and user correction validation. |
| Editor replay | Owned stable event IDs, checkpoints/deltas, activity union, separate deliberate timer, 90-day retention | Existing protocol and storage tests pass. Real installed editor coverage remains unverified. Visible text alone never claims complete source. |
| On-page Orby | Locally bundled shared character, text/available voice input, current-code context, caret metadata, explicit Go to line, signed-in website relay | Visual preview inspected. Installed coaching round-trip and line navigation remain unverified. This reads editor/DOM context, not screenshot vision. |
| GitHub | Selected repository commit/file collection and evidence inspection | No learning repositories are currently selected. It cannot award learning progress from unspecified repositories. |
| Sheets/calendar/push | Existing adapters and durable queues | Not connected or live-verified in this pass. No original sheet date repairs or approval changes occurred. |

## Observed missing data

The owner's signed-in LeetCode page shows five Maximum Average Subarray I attempts on 8 June 2026: one Accepted and four Wrong Answer. Orbit did not contain those complete attempts. This demonstrates why public accepted activity does not meet the requirement. The v0.4 history importer targets this gap but has not established that those records reached the database.

## Cadence and failure semantics

The open website asks for synchronization every minute and reloads shared state every 30 seconds/focus. Provider minimums remain 15 minutes for LeetCode/Codeforces and 30 minutes for GitHub/calendar, with backoff. The previously published cloud runner has an hourly hosting cadence; it has not been updated here. Extension events are queued promptly and retried by a one-minute alarm while the paired signed-in site is available. These are different mechanisms; the platform profiles are not continuous live streams.

The extension displays capture/history gaps and keeps queued records attached to their original owner and origin. Profile observations are acknowledged only after the website saves them. A locally queued event is not proof of ingestion. Rejected provider payloads can hold the ordered queue; failed-job inspection and installed reconciliation tests remain necessary.

## Next acceptance sequence

1. Extract the updated `public/orbit-extension.zip`, replace the existing extension files, reload the extension and refresh platform/Orbit pages. Pair to Local preview at the same chosen origin.
2. Open the signed-in Maximum Average Subarray I submissions page. Confirm the extension reports queued history, then actual website attempt IDs/source snapshots appear once only. Confirm imported timestamps cannot finish today's revision task.
3. Inspect editor context on LeetCode and Codeforces. Unknown source/caret must stay unknown. Ask a hint, verify the saved coaching exchange, and use Go to line against a real numbered source.
4. With normal authorized practice, verify an actual new submission's request code, final verdict and timestamp across extension, journal, analysis and queued sheet changes. Do not submit a fabricated solution to prove capture.
5. Interrupt the paired site, resume it, and verify acknowledgements without duplicates. Verify actual contest outcomes against provider pages before accepting them as complete.

Automatic approval review rejected native Arc access with the message that Computer Use was not approved to use Arc. No more specific reason was returned. The installed extension was therefore not reloaded or verified through its manager in this pass.

## 11 October — updated local evidence

The v0.5 local route no longer needs a website relay tab after pairing. Scoped device authentication and a real two-turn conversation were exercised through cookie-free HTTP; the temporary test device was revoked. An extension background queue fixture also settled captures with zero website tabs. Its minute alarm requests synchronization on the backend. This does not imply cloud processing with the Mac off: the local backend must run, and a private cloud device API remains undeployed.

Actual fresh LeetCode captures reached the dashboard during inspection: two accepted solves today, one inspected stored C++ source, and observed editor activity. Historical source imports were also accepted by the device endpoint. Their completeness, precise provider coverage, contest metadata and platform line navigation still require a reconciled installed acceptance run. No fabricated practice submissions were made.

The guide now stores plain questions and structured context in canonical problem threads, loads saved history, refreshes queued answers and includes original numbered changes since the last coached snapshot. Popup questions continue on the coding page rather than opening a second chat. Website continuation uses saved context labeled explicitly; that is distinct from the extension's live editor read.

Voice error/cleanup paths are tested, but physical microphone quality is unverified. The v0.3 screenshot errors came from an old popup and invalidated page script. Verify the installed popup says v0.5.0, reload the existing extension and refresh platform pages after replacing files. Re-pair only if direct pairing is missing/expired; existing v0.5 grants are retained. The native Arc manager remains inaccessible due to the earlier automatic approval rejection.
