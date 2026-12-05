# LeetCode profile refresh and contest reconciliation — 19 October 2026

## Result

LeetCode profile refreshes continue after an extension imports signed-in profile
information. Solved counts/recent accepted submissions, contest history and the
daily calendar use independent public requests. A failed or malformed section
retains its prior data and reports partial/error coverage while successful
sections advance. A complete failure does not update the last successful refresh.

Both browser imports and public refreshes use the same validation and per-section
observation metadata (`source`, `at`). An observation with an earlier known time
cannot replace a newer section. Browser payloads are validated atomically before
saving; owner and LeetCode-handle checks remain enforced. Existing unrelated stats
are preserved. A valid empty history clears older contest results/rating rather
than retaining stale performance indefinitely.

No schema, authentication, RLS, object-storage permission, extension permission or
paid-service change is required. Existing extension profile payloads remain
compatible; no extension update is needed for this checkpoint.

## Actual account evidence

A read-only public GraphQL probe returned HTTP 200 with no GraphQL errors:

- `userContestRanking: null`.
- Two attended entries: Weekly Contest 522 and Biweekly Contest 192.
- Both entries report rank `0`, rating `1500`, zero solves out of four and zero
  finish time. Orbit keeps the reported rating but does not plot it as verified
  competitive performance, or invent a missing rank.

The corrected account-scoped refresh then saved through the existing leased sync
path with an unchanged-handle/credential guard. Receipt:
`work/leetcode-live-check.json`, 2026-10-19 16:55:52 UTC.

| Measurement | Result |
| --- | --- |
| Public solved count | 201 |
| Calendar days returned | 114 |
| Ranked entries | 0 |
| Entries without a reported rank | 2 |
| Overall contest rating | Not reported |
| Retained LeetCode attempts before / after | 59 / 59 |
| Contest/calendar section errors | None |

This is evidence of successful retrieval and owned persistence, not evidence that
LeetCode's upstream account history is complete or that the user never competed.
The source exposes no recoverable positive rank in these two entries.

## Presentation and skills

Read-only skills applied: `/Users/shashwat/vscode/Skills/skills/ste/SKILL.md`
and `/Users/shashwat/vscode/Skills/skills/better-ui/SKILL.md`. STE guided the
source/coverage wording. Better UI's instruction that broken interactions outrank
surface polish guided this small functional checkpoint. The restored palette,
component library, filters and motion behavior are preserved. No skills files
were changed.

| Severity | Location | Before | After | Why |
| --- | --- | --- | --- | --- |
| MEDIUM | `components/ProfileContests.tsx:19` | Unranked attendance contributes to the headline; zero solves are hidden | Ranked-results headline, separate unranked count and visible 0/4 | Grouped labels distinguish observations from competitive evidence |
| LOW | `app/workspace.css` (`.contest-total > small`) | Additional summary runs into the preceding label | Block spacing on desktop/tablet and a separate wrapped line on phone | Keep existing density while separating related information clearly |
| LOW | `components/WorkspaceApp.tsx:119` | Two entries are labeled “contests” in connection health | “Reported entries” for LeetCode | Use the same source language in both surfaces |

Approve the inspected contest information/layout scope. This is not a broad
UI/motion/accessibility approval. Existing phone platform-filter targets measure
40px; this checkpoint did not change that shared control. Physical-phone behavior,
Arc frame pacing, all-screen contrast and reduced-motion/10%-speed animation
inspection were not verified here.

## Verification

- 437 automated tests pass (10 added): browser-import refresh recovery, section
  failures, atomic validation, null/empty ranking, source freshness after serialized
  persistence, owner/handle guards, old payload compatibility and last-success time.
- Type checking, focused lint, app/worker production builds and diff whitespace
  checks pass. A concurrent type-check/build initially raced generated files;
  the type check passed when rerun after the build completed.
- Real signed-in Profile at desktop 1280×1000, tablet 820×1180 and phone 393×852:
  observed labels, platform filtering, zero solves and no document-wide horizontal
  overflow. Screenshots: `work/leetcode-contests-desktop.jpg` and
  `work/leetcode-contests-phone.jpg`.
- Separate synthetic component checks exercised a ranked graph/result, retained
  results after failure, and a complete empty response. No synthetic records were
  saved to the real workspace. The temporary preview was closed afterwards.
- Local website restored on 5173. Rebuilt worker resumed; completion ticks with
  zero recorded failures were observed. This short observation does not prove
  sustained background reliability.

## Limits and next checkpoint

The public accepted-submission feed remains bounded to its latest 20 entries.
Failed submissions, code, replay and active time require extension capture.
Signed-in browser imports are stamped on receipt because legacy payloads have no
source-capture timestamp: a delayed legacy payload can look newly received. The
new metadata prevents *known* older observations from overwriting newer ones; it
cannot establish the true upstream age of queued legacy data.

Codeforces v0.8.14 installed-device retest remains explicitly deferred at the
user's request. Next independent work: validate generated editorial/coaching
quality against real attempt evidence and representative C++ execution, then
continue worker/release reliability gates. No deployment or hosting choice was
made. Landing page and interviewer mode remain late-stage work.
