# Orbit functionality audit — 11 October 2026

Local implementation and observed owner records, not a completed release acceptance run. Runtime remains D1/R2; Supabase/Postgres is a prepared foundation rather than the active database. The published site is an earlier version.

## Actual observations

At this checkpoint the local workspace held 739 tasks, 207 problems and 87 attempts: 26 LeetCode, 59 Codeforces and two manually labeled records. Thirteen attempts had retained source; that is not complete source coverage. Historical Remove Duplicates from Sorted Array Accepted and Wrong Answer records arrived with code. Today's Sum of Squares of Special Elements and Longest Resilient Subarray I accepted captures also retained code. Recent coaching questions retained the problem URL and code snapshot. The user's screenshot separately demonstrates extension conversation continuation, saved website history and a line action.

Three analysis jobs were failed because the model returned an array instead of a finding object. The request now constrains the provider to one object with the required title, body, uncertainty, action and kind. Validation still rejects malformed/empty actions. Existing failed jobs retain their backoff and budgets; successful recovery has not been observed in this pass. [Gemini structured output contract](https://ai.google.dev/gemini-api/docs/structured-output).

| Agreed behavior | Status and evidence | Still required |
| --- | --- | --- |
| Automatic LeetCode submissions/code | Partial, real captures and historical attempts in local storage | Reconcile every attempt against signed-in history; broader fetch/XHR/contest coverage |
| Codeforces submissions | 59 public submissions saved; provider reports zero API sources returned | Authorized own-source coverage and installed capture acceptance |
| Problem conversations/current code | Recent saved questions have problem and source context; real two-turn memory verified earlier | Representative debugging/hint/approach-pivot quality evaluation |
| Direct sync with Orbit tab closed | Paired device requests and zero-tab queue tests pass; synthetic voice round-trip passed | Sustained installed no-tab practice run; local backend must stay running |
| Editor activity/replay | Observed activity shown independently of deliberate timers; protocol/deduplication/90-day retention tests pass | Reconcile complete actual edit/replay history; editor visibility/caret coverage |
| Submission diffs, pivots, revision | Source snapshots and adjacent comparisons implemented; order/enrichment tests pass | Human-reviewed semantic classifications; accepted verdict never proves mastery |
| Problem/profile data | Actual platform observations saved; lifetime counts, platform filters and activity UI implemented | Contest participation/result accuracy, timestamp boundaries and complete attempt denominators |
| Voice calls | Backend recording now default; measured waveform, silence finalization, voice playback state, interruption and hangup implemented | Physical microphone, transcription of C++ identifiers, audible TTS and echo checks in Arc/iOS |
| Orby movement/morphing | Clipped shell resizes with stable content/renderer dimensions; exclusive history/reply; curved line travel and marker | Sustained installed frame measurements and live editor geometry across layouts |
| Learning review/insights | Evidence references, uncertainty/actions and corrections implemented; structured finding contract repaired | Three failed jobs recovering; review recommendations measurably useful with real examples |
| GitHub development evidence | Adapter, commits/diffs and task criteria implemented; provider says choose repositories | Select learning repositories and verify a real commit-to-task outcome |
| Sheets mirroring | Adapter and conflict-aware targeted writes implemented; currently not connected | Authorized configuration, real formula/format preservation and date-change readback |
| iCloud availability | Adapter implemented; currently not connected | Credentials/setup and actual authenticated read-only synchronization |
| Planner/recovery | Tests cover capacity, ≤2h blocks, prerequisites, exams, approved buffers and undo | Approve initial schedule; live missed-day/return-day and cross-device acceptance |
| Search and personal difficulty | Search/coaching intent routing and editable personal difficulty tests pass | Broader real cross-section search journey; company tags dataset remains absent |
| Multi-user/cloud deployment | Ownership/version guards and Postgres foundation implemented | Verified Postgres runtime migration, cloud device endpoint, unattended jobs and deployment |
| Notifications/export/restore | Implemented adapters and record workflows | Real installed iPhone/iPad delivery and independent restoration acceptance |

## This pass's validation

- 99 tests, TypeScript and production build pass. Extension scripts pass Chromium-compatible encoding/syntax checks.
- Real synthetic WAV → configured Gemini transcription → direct authenticated coaching → two saved messages passed. Temporary QA device revoked. No physical microphone, platform solve, timer or source-sheet write was used.
- Browser preview inspected at desktop, 768×1024, 390×844 and 390×480. Microphone/provider/capture are disabled there; listening levels and example answer are synthetic. Controls stayed within the screen and content did not introduce horizontal overflow. One 120-frame procedural character sample had median 8.3 ms, p95 8.9 ms and no intervals over 33 ms on this Mac/IAB. This is not a guarantee for Arc, real platform pages or phones.
- Native Arc control was denied by automatic approval review earlier. Updating the existing unpacked directory is possible; browser reload and real mic/playback acceptance remain user-operated.

## Next acceptance order

1. Reload v0.7 in the existing folder, refresh the problem page, and verify permission → measured waveform → pause → spoken reply → listening again. Test interruption and hangup.
2. Reconcile an authentic problem's attempt IDs, verdicts, code, chronological differences and conversation in Tracker. Confirm old history doesn't finish a new revision.
3. Recover analysis jobs with the constrained output, then evaluate actual hints/changes and actionable recommendations with uncertainty and corrections.
4. Select GitHub learning repositories; connect/verify Sheets and calendar. Approve the initial timetable before dates change.
5. Complete Postgres/cloud migration, cross-device access and private release gates. These cannot be claimed completed by the current local extension work.

### v0.8 conversation follow-up

The website now has a saved Chats workspace, with owner-scoped search, paging, continuation, independent new-chat IDs and versioned titles. Real read-only checks returned 14 saved conversations and retained source context for the Remove Duplicates conversation. API rejects anonymous access and invalid/missing targets. The extension uses the same durable messages and supports earlier history pages.

Composer position is fixed below the transcript, including throughout measured resize motion (0.01px maximum preview drift across 55 sampled frames). Guidance outlines the measured writable editor row; source changes invalidate old targets. The extension folder was updated to 0.8.0 and all scripts passed packaging checks. Arc must reload it and refresh coding pages to replace old scripts. This pass did not verify real microphone hardware or browser playback, and does not change the integration, hosted-job, deployment or database-migration gaps above.
