# Automatic problem tracking — 14 October 2026

Implemented in the local preview and extension package v0.8.8. This checkpoint
improves capture identity and automatic time measurement. It does not migrate
storage, redesign the workspace, approve roadmap dates, or claim complete
platform-history coverage.

## Working behavior

- Submission and activity capture share a canonical problem-context reader.
  LeetCode headings must match the URL's slug; a solution heading such as
  `APPROACH` cannot replace the question title. A stale heading after single-page
  navigation does not supply the next problem's statement. Codeforces submission
  pages resolve the problem from the exact submission row, not neighbouring links.
- A later matching LeetCode capture can repair an observed title. Its previous
  title remains in `titleHistory`. Imported personal problem labels and notes stay
  intact. Existing corrupted titles are repaired when matching metadata arrives,
  not by a speculative batch rewrite.
- Opening a problem tab alone does not start timing. Deliberate interactions with
  its statement, supported editor, test area, or Run/Submit controls start or renew
  a bounded activity allowance. A page scroll also counts on supported pages.
- The journal separates active editing, estimated problem work, and the elapsed
  window. Reading/testing work is included only in new captures. Both activity
  measures allow up to 60 seconds after interaction. Silent thinking is ambiguous;
  work on paper, another page, and missing captures remains unmeasured.
- Hidden/background tabs stop accumulating activity. Returning to a tab requires
  a fresh interaction. Pulses are capped at five seconds, so sleeping or delayed
  devices cannot create a long inferred session. Durations use the browser’s
  monotonic clock, so system-clock changes do not inflate them. Account changes discard the
  preceding account's pending timing sample.
- Timing works with replay disabled and no longer polls editor source in that
  mode. Only durations and problem identity are sent for activity; submitted code
  remains part of the separately authorized submission capture. No key values,
  mouse paths, camera, global keyboard activity, or screen images are collected.
- The supported LeetCode request bridge marks submission start even when a normal
  click is absent. Captured code remains attached to that exact request/verdict.
  Accepted verdicts end the interaction allowance; a subsequent solve excludes
  work preceding that acceptance. A resubmission is not labelled a revision merely
  because time passed; a linked roadmap revision task supplies that meaning.
- Journal reads refresh on focus/visibility and every 30 seconds while visible.
  Refresh preserves local notes/editorial drafts, an explicit attempt selection,
  and loaded older timeline rows. Existing code stays visible during background
  refresh instead of being replaced by a loading state.
- Dashboard's existing daily activity read continues to report foreground editor
  time independently of session timers. Its polling path reads activity even
  when the workspace revision did not change. Estimated problem work is currently
  a per-attempt journal metric, not a replacement for day-level editor totals.

## Storage and compatibility

`drizzle/0006_lazy_ronan.sql` adds nullable `editor_events.engaged_ms`; old rows
remain unknown. The additive migration is applied to the local preview only.
The event schema rejects negative, inflated, or contradictory durations. Event
identity/hashes retain acknowledgement and deduplication behavior. Overlapping
intervals are unioned within each metric rather than counted twice. New per-attempt
compact totals persist through the existing synchronization path and archive
records; detailed events retain the existing 90-day policy. No new daily aggregate
or replay-object backup capability is claimed.

Runtime remains **D1/R2**. This does not establish Supabase Auth/Postgres cutover
or cloud availability when the local backend is stopped.

## Validation

- **208 tests pass**, including the actual content script with replay off, canonical
  title selection, stale navigation, Codeforces submission identity, idle/background
  behavior, accepted boundaries, legacy events, owner isolation, deduplication,
  actual SQL/object ingestion, and the existing capture → Dashboard review →
  confirmation → fresh revision workflow with isolated records.
- Typecheck and production build pass. Focused backend/new-file lint passes.
  ProblemWorkspace retains one existing hook lint error (two at baseline); the
  entire codebase is not reported lint-clean. Conservative unused-code audit has
  no unreachable authored files; React DOM remains a framework dependency.
- Extension bundle is rebuilt and 18 scripts pass Chromium-compatible UTF-8 and
  JavaScript syntax checks. Permissions are unchanged.
- Real saved Move Zeroes history was read without changing it. It shows captured
  editor activity and **Not captured** for the new problem-work metric, correctly
  preserving unknown older coverage. Desktop 1280px, tablet 820px, and phone 390px
  journal views have no horizontal page/dialog-body overflow.
- Proof: ignored `outputs/automatic-tracking/journal-desktop.png`,
  `journal-tablet.png`, and `journal-phone.png`.

## Remaining acceptance

Reload the existing extension using `public/orbit-extension.zip`, then refresh
coding pages. Check a fresh reading → edit → failed attempt → accepted attempt →
Orbit journal/Dashboard journey. Verify supported test-area selectors, platform
request coverage, exact source snapshots, and visibility boundaries in the actual
Arc installation. Build/fixture checks do not establish installed capture, physical
phone/iPad behavior, complete Codeforces source coverage, or a fresh real learning
confirmation. No synthetic practice, schedule acceptance, sheet write, coaching
request, or deployment was initiated for QA.

Review this checkpoint before starting the next feature. Meaningful insight actions,
missed-day recovery acceptance, integrations, voice, and production cutover remain
separate backlog items.
