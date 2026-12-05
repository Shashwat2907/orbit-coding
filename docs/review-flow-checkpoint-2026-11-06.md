# Review evidence and next steps — 6 November 2026

## Working journey

Review now leads with the finding, captured verdict pair, supported code
observations and one next step. Dated evidence links open the particular
submission, task, problem, conversation or development change. Supporting
activity totals sit in a keyboard-accessible disclosure. The unsupported
“Sunday evening” header is removed; this does not change scheduling.
All findings / Next steps / Progress, search and dismissed findings can be
combined. Empty results explain how to recover. Plan revisions opens the
existing revision-list journey. Existing usefulness, dismissal/restore,
correction, additional actions and source-limit controls remain available.

Comparison requires both linked sources, a valid ordered timestamp pair, matching
problem identity and no known manual/platform association conflict. Expanded
code observations additionally require the saved quote-grounding record. Matching
a quote is explicitly separate from proving correctness, complexity or mastery.
Legacy unchecked analysis keeps its existing interpretation and links; it does
not acquire a new “supported observations” section just by being displayed.
Missing records can still be explicitly looked up rather than fetched per row.

An analysis with supported changes now subsumes its duplicate line-count finding
only when both compare the same pair. Raw comparisons remain when the analysis
is absent, unsupported or about a different pair. Attempts, source and saved
feedback are not deleted. Feedback source versions include newly displayed code
observations: changing those details makes earlier feedback stale, retains the
correction, and resurfaces the finding for review. Some previously dismissed
supported analyses can therefore reappear once when their expanded detail first
becomes part of the source version. This does not re-approve old corrections.

No new polling, provider call, database table, authentication rule, worker,
package or extension change. Automatic editorial generation remains on;
editorial polish and interviewer mode remain deferred.

## Skills and layout decisions

Applied the read-only project STE/better-ui skills and Impeccable Operate/layout
principles. Preserve graphite/porcelain, amber state cues, existing typography,
normal controls and guarded inspectors. One reading ledger replaces repeated
nested cards. Evidence is a supporting rail on larger screens and stacks in
reading order on phones. Code uses monospace; prose remains system sans. Filter
controls are at least 44px high, state remains visible, and no decorative motion
or new first-load sequence was added. Historical docs/DESIGN.md colors are
superseded by AGENTS.md and docs/design-system.md. No skills files changed.

React review: a memoized evidence model uses the already-loaded snapshot and a
shared lookup context. Filtering derives state without effects or listeners;
keys use source IDs. Text/quotes are escaped by React. No new raw-HTML rendering
or per-finding fetch waterfall is introduced.

## Verification and limits

726 automated tests and type check pass. Six new tests cover exact source pairs,
missing/unlinked/reversed/cross-problem/invalid/association-conflict sources,
legacy unchecked observations, duplicate suppression without record deletion,
feedback invalidation/correction retention, combined filters, unique evidence
links and input immutability. Existing native PostgreSQL-engine route tests cover
save/reopen, concurrent progress, stale/foreign rejection and regeneration.
Focused lint passes. WorkspaceApp retains its pre-existing 30 lint errors and
2 warnings, unchanged. The design scan reports only two old accent-border
warnings at workspace.css lines 29/183 outside this scope.

The actual WorkspaceApp and Review components were checked with isolated sample
records at desktop 1440×1000, tablet 820×1180, phone 393×852 and light 320×800.
Checked exact comparison and individual earlier-attempt destinations; filters;
search/empty recovery; usefulness; dismiss/restore; failed save with unchanged
rating and retry; correction draft close guard/save; existing bookmark entry;
analysis limits; keyboard activity disclosure; and revision-list navigation.
Long heading/quote wrapping has no page or article overflow. Keyboard checkbox
focus has a 3px solid outline. The muted dark reading text measures 8.15:1 against
its surface. No console errors were found. No real owner records or provider
requests were involved; sample state resets on full preview reload. Native
reduced-motion preference was not toggled, and no new motion was introduced.

Evidence and sample-data screenshots: work/review-flow-2026-11-06/.
The temporary preview and tab are closed; viewport override reset. This is one
Review checkpoint, not completion of the wider website redesign or a new
full-history model-accuracy acceptance.

## Release

The tested production build `dpl_HMiRe94FrYP5WmVfYpnhCCdEbKWG` is live at
https://orbit-coding.vercel.app. All 25 staged and 19 live page/access/signed-
download checks pass. The canonical alias resolves to that exact build. A
30-minute error/fatal scan returned no matching logs; this is limited observation,
not owner-session acceptance. The prior Roadmap build remains the rollback
target. No extension update is required. Review this checkpoint before broadening
the remaining UI work.
