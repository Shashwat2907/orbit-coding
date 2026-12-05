# Profile activity recovery — 7 November 2026

## Result

Profile activity refreshes when the workspace receives a new coding attempt,
verdict or provider-calendar refresh. It does not refetch historical activity for
unrelated chat, note or editorial changes. The existing workspace refresh/capture
mechanism supplies the changes; this checkpoint adds no background polling.

Changing platform cancels the old request. Responses, delayed JSON, failures and
timeouts are checked against the committed selection before updating the view.
Returning to an earlier platform starts a distinct read even if its earlier
result is cached. A 15-second request deadline releases the retry control.

Loaded calendar totals, coverage and recent work remain visible if refresh fails.
An initial failure is an error, not zero activity. Refresh/Retry activity keeps the
selected platform, supports keyboard use and prevents duplicate active requests.
Recent work still opens the saved attempt; full source stays on that detail path.

## Data transfer

The Postgres and D1 readers now select only six recent-attempt fields at the
database: ID, title, platform, problem URL, timestamp and verdict. They return at
most eight records, ordered by timestamp and ID. Profile does not need reviews,
editorial generations, source-object references or timing/history payloads there.
The provider-data read selects only LeetCode's daily calendar, excluding contest,
GitHub and other connection payloads. Owner predicates remain on every query.

Regression fixture with deliberately large unused review/provider metadata:
the recent/calendar result fell from **2,305,041 to 1,460 JSON bytes** on both
database implementations. This measures the synthetic projected result, not a
production billing reduction. Journal tests still recover the full saved review
and private source through their existing route.

Five-pattern egress review, confined to this reader:

- Unused fields: removed from the recent and connection SQL projections.
- Pagination: the recent list remains bounded to eight; no new unbounded list.
- Repeated reads: only activity-relevant changes or explicit refresh trigger reads.
- Application aggregation: historical activity still reads four summary fields
  per captured coding attempt. It is not a constant-size aggregate, and will grow
  with history. Moving that merge into SQL is separate work; no full source or
  review is read for it.
- Join duplication: these queries have no joins.

No database provisioning, schema migration, auth change, provider change, new
paid service or production record mutation was needed.

## Design and skill decisions

Applied the read-only STE, better-ui, Impeccable hardening/craft guidance and Neon
egress guidance. Kept the current graphite/porcelain palette and existing layout.
Refresh and platform controls wrap naturally and have at least 44px height.
Recovery copy names the action and explains when old data is still shown. Long
recent-work titles wrap inside their button; the verdict and detail affordance
remain visible. Removed the redundant section-number eyebrow on this surface.
No new motion was added to frequently used loading/filter/retry states.

| Severity | Location | Before | After | Why |
| --- | --- | --- | --- | --- |
| High, resolved | Profile activity read | Old responses could overwrite current state | Abort and committed-scope guards, including JSON completion | Filter selection must agree with displayed data. |
| High, resolved | Profile refresh error | Loaded activity disappeared | Cached data remains, explicit retry and deadline | A temporary outage must not erase the usable reading surface. |
| Medium, resolved | Profile activity controls | No manual refresh; captures did not invalidate activity | Scoped freshness and keyboard-accessible refresh | New work appears after the existing workspace refresh without unrelated rereads. |
| Medium, resolved | Recent work on phones | Unbroken titles could overflow | Title/verdict wrapping | Preserve the saved-attempt target at narrow widths. |

Approve for the changed activity surface. This is not approval of the entire
Profile/settings design, existing contest controls or untouched heatmap targets.

## Verification

- 779 automated tests pass. Nine new component regressions cover stale parsed
  responses, old failures, A→B→A, cached failures, initial errors, captures,
  provider refresh, timeout and unmount behavior. Two new database tests check
  projection size, eight-record ordering, platform/owner isolation and full
  journal source/review retention.
- TypeScript passes; focused ESLint passes. Existing unrelated `any` in the
  contest parser remains outside this change. Impeccable detector: no findings
  on the changed component.
- Actual WorkspaceApp/current CSS, synthetic-only browser fixture: desktop
  1280×900, tablet 820×1180, phone 390×844. No document overflow; controls wrap,
  retries recover, long titles wrap and Recent work opens the matching source.
- Browser request count stayed at 5 after an unrelated workspace update and
  became 6 after a synthetic captured attempt; selected platform stayed intact.
- Keyboard Enter retries successfully. Error/status text uses the existing
  readable muted token (rgb 182/180/174 on graphite); state is conveyed in text.
- Isolated preview stopped; agent tab closed and viewport reset.

Screenshots and test logs: `work/profile-activity-2026-11-07/`.
Real owner/device activity was not fabricated or edited for this check. It remains
appropriate to confirm the next genuine solve on the hosted Profile page.

Live at https://orbit-coding.vercel.app/?view=profile. Deployment
`dpl_GBfZ5zS9CvRk8QiYJJiei4xovM7q` is READY and assigned to the canonical domain.
37 staged and 32 live access/artifact checks passed. Rollback deployment:
`dpl_AyXAs9GAqjzjP7CYswzHvA6UhmVn`. A limited 30-minute error/fatal log query returned
no matching entries; this is not a long-running availability guarantee. Chrome
v0.8.25, signed Zen v0.8.24 and the installed Safari application are unchanged.
The detailed release receipt is `work/profile-activity-2026-11-07/release.json`.
