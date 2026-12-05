# Tracker controls — 5 November 2026

## Problem and behavior

Changing search, a filter, record kind or page could leave the previous rows and
pagination clickable beneath the new controls. A late response could also replace
new results after its request had been cancelled. Failed initial reads looked
like a successful zero-result search.

Tracker now associates each result with the filters and offset that requested
it. Obsolete rows/counts/pagination disappear immediately, including during the
existing 180 ms debounce. Global filter options remain available. A same-filter
background refresh retains the existing rows. Cancelled responses and errors
cannot overwrite the current result; a late topic-refresh failure cannot leave
a different search stuck loading. Failed reads have an explicit retry state;
actual empty results remain distinct. Retry preserves the filters.

The existing journal and bookmark targets, filter semantics, request cadence and
metadata behavior are preserved. No new polling, provider, database schema,
authentication or extension changes are required.

## Verification

- Nine regressions execute the actual component with controlled hooks, timers,
  responses and delayed JSON. Cover filter/key changes before debounce, obsolete
  success/error responses, pagination reset (including returning to a prior filter), failure/retry, same-filter refresh,
  problem/attempt/bookmark targets and stale metadata errors.
- Full automated suite: 691 passed. Type check and scoped lint passed.
- Isolated current component/CSS preview at desktop 1440×900, tablet 820×1180 and
  phone 393×852: search/loading, error/retry/empty, keyboard topic selection,
  page 41–44 followed by a filter reset, problem/bookmark callbacks and attempt
  switching checked. No horizontal document overflow at these sizes. Phone
  dropdowns and bookmarks measured 44 px tall; bookmarks 44 px wide.
- These are synthetic UI and local regression checks. They do not claim a new
  owner-session acceptance or verification of the journal editor itself. No real
  notes, bookmarks, submissions or progress were changed.
- Released to https://orbit-coding.vercel.app as
  `dpl_6hbsXjhqNpiQM8odCbMmeeHf2HeV`; canonical alias verified. Production
  build, 22 staged checks and 18 live access/download/browser checks passed.
  The scoped 30-minute error/fatal log scan returned no records; this is a
  limited observation, not owner acceptance or a future reliability guarantee.
  The isolated preview server is stopped. No extension update is needed.

## Skills and scope

Applied read-only STE, better-ui and Impeccable hardening guidance. Preserve the
current graphite/porcelain/amber interface. Give immediate static loading/error
feedback for frequent filter actions; add no expressive motion to keystrokes or
routine row changes. This is functional hardening, not the deferred redesign.

Evidence: `work/tracker-controls-2026-11-05/`. Next checkpoint: journal edits and
saved-chat/draft checks. Editorial generation remains enabled; editorial polishing
and the full website redesign retain their separate place in the product map.
