# Tracker topics and manual problems — 17 October 2026

## Delivered scope

Hosting selection is paused at the user's request. This checkpoint completes
platform topics and manually tracking an unsolved LC/CF problem. It preserves the
restored porcelain/graphite workspace and existing journal/history features.

- Tracker → **Add problem** accepts a canonical HTTPS LeetCode/Codeforces problem
  URL, previews available title/topics/difficulty/rating, and accepts a personal
  title, topics and notes. Save opens the existing problem journal.
- A duplicate URL opens its existing journal without replacing annotations.
  Manual tracking creates no submission, accepted solve, task, time or AI analysis.
- Public platform tags are stored separately from personal topics, imported topic
  text and personal difficulty. **Topics & platform details** in the journal lets
  the learner edit personal topics with a stale-edit conflict guard.
- Tracker has a custom topic dropdown and searches both platform and personal
  topics. New unsolved items appear in latest activity; latest solved retains its
  accepted-submission meaning. Existing platform/status/company/order filters remain.
- Codeforces capture preserves returned problem tags/rating. Automatic processing
  backfills at most three due problem records per pass using public metadata,
  a one-hour request cache, seven-day saved freshness and bounded failure retry.
  This consumes no AI allowance. Tracker refresh handles up to five shown records;
  journal refresh handles its selected record. Personal edits survive refreshes.
- LC metadata uses its currently available public question response. Regular CF
  problems use the public problem catalog matched by contest ID **and** index.
  Gym uses its separate contest metadata path. No page-provided destination or
  cookie/token is sent upstream. Public source failure leaves manual tracking usable.

Codeforces live verification exposed a source behavior change: the standings
endpoint rejected pagination arguments. The regular-problem metadata path now
uses `problemset.problems`, verified against Theatre Square. This does not establish
full CF submission/contest/installed-extension readiness.

## Verification

- 356 regression checks pass, including real local Postgres-engine persistence
  through the actual tracker routes, public-response redaction, duplicate handling,
  owner isolation, stale topic edits, concurrent unrelated notes, backfill limits,
  retries and matching metadata across CF contests. All tests use isolated records;
  they do not create demonstration problems in the user's account.
- Live public lookups: Jump Game → Array / Dynamic Programming / Greedy, Medium;
  Theatre Square → math, rating 1000. Gym availability remains not live-verified.
- Read-only native audit after restarting the approved local worker: 21 records
  had successfully saved fresh metadata, 59 had platform topics (including preserved
  provider tags), and zero had a saved unavailable status at that snapshot. Full
  backfill is incremental, not already complete.
- Actual components inspected in an isolated browser fixture at desktop, 820px
  tablet and 393px phone widths using the app's compiled stylesheet order.
  Checked custom topic selection, fetched preview, add → journal, duplicate
  protection, personal edit → save → platform refresh, clean-state adoption of
  newer saved topics, preservation of dirty topics during a remote update, phone slide layout and
  horizontal bounds. The fixture uses synthetic data and cannot establish the
  user's signed-in Arc journey. Arc access was previously denied; no cookies or
  credentials were copied. Native route/storage tests and live metadata persistence
  are separate evidence from these UI checks.
- Type checks, focused lint and production web/worker builds pass. Existing broader
  codebase lint findings are not claimed resolved by this checkpoint.

## Skill decisions and UI review

Read the user's `ste` and `better-ui` skills from `/Users/shashwat/vscode/Skills`.
No skill file was changed. Use existing controls, tokens, custom Select, Dialog
motion and mobile slide behavior. Keep typing/filter feedback immediate and avoid
adding a decorative motion system or redesigning the workspace.

| Severity | Location | Before | After | Why |
| --- | --- | --- | --- | --- |
| Medium | `components/TrackerBrowser.tsx` | Pagination reset through an effect could issue an extra filtered-page request | Filter identity determines page zero directly | Avoid cascading updates during frequent filtering |
| Medium | `components/ProblemTopics.tsx` | A delayed saved record could leave clean form values stale | Adopt newer personal topics only when the draft is clean | Background refresh must preserve edits and show accurate saved values |

Approve the inspected component layouts. Not verified: a fresh signed-in Arc
Add Problem journey, physical-device keyboard behavior or new motion performance.
No new motion was introduced; existing motion problems are not declared solved.

## Remaining work

- Named private revision lists/bookmarks are the next checkpoint after feedback.
- Structured theory/resource tracking is deliberately later; this Add Problem
  form does not yet accept arbitrary articles/playlists or claim resource progress.
- More useful evidence-backed review actions and full real CF acceptance follow.
- No extension reload is required for this website/worker update. Full hosted
  unattended operation, hosting choice and deployment remain deferred.
