# Saved-chat and navigation drafts — 6 November 2026

## Behavior

The mounted workspace owns a small private in-memory draft store. Chat drafts
retain their conversation and typed/dictated/voice attribution across thread
selection, another workspace view, and browser Back/Forward. Journal note drafts
retain text and their saved-note baseline across the same route unmounts; an
explicit journal discard clears its entry. Saving or clearing a draft removes
only the matching entry. A pending note save remains protected, and a later
acknowledgement does not erase newer edits.

A successful chat send clears only the raw draft text/source submitted. Later
text and drafts for other conversations stay intact. A synchronous pending lock
prevents rapid duplicate sends, including after leaving and reopening Chats.
Failed/ambiguous sends preserve the draft and reuse the request ID for an
unchanged question. The existing server job receipt deduplicates that ID. A
context refresh alone does not change it; changed text/mode/confirmation starts
a new attempt. Success releases the receipt, allowing an intentional repeated
question later. Another thread's pending send has a clear static status.

Library responses are scoped to the query and current request sequence. Older
successes/errors cannot replace a newer search; obsolete rows hide during the
existing debounce. Stale thread-load errors cannot appear in a newly chosen
thread. Existing saved threads, context, message history, test-chat filtering,
solution confirmation and typed/voice boundaries remain in place.

## Privacy, limits and performance

Drafts exist only in one mounted WorkspaceApp instance. No browser-storage,
server draft table, AI upload, extra polling, new package, auth change or schema
migration is introduced. Saved conversations/notes still use existing storage.
Full reload, tab closure, authentication reload or OS termination does not
recover these in-memory drafts; the existing standard browser-leave warning is
also active when a draft is retained in a different workspace view. Native
prompts depend on browser/lifecycle behavior and were not owner-device tested.

The workspace subscribes imperatively only to maintain its leave warning; it
does not rerender the entire app on each draft keystroke. Chats subscribes to the
small immutable snapshot. The store is instance-owned rather than module-level
mutable account state. Query scope refs update after commit. No measured live
latency or provider-transfer savings are claimed.

## UI and skills

Preserve graphite/porcelain/amber and the current chat layout. Static sending,
error and draft cues carry the state; no typing animation or broad redesign.
Phone composer actions are 44×44 px and the input remains 16 px. Apply the
read-only STE/better-ui/Impeccable guidance and the React review checklist.
No skills files were changed.

## Verification

- 717 automated tests pass, including six store regressions, ten tests of the
  actual ChatsWorkspace, and an added actual-journal unmount/remount check.
  Coverage includes thread separation, late acknowledgement, rapid double
  submit, retained later typing, null-save retry, retry after remount, changed
  text versus refreshed context, and old library responses.
- Type check and new logic/test lint pass. Existing component lint findings
  remain unchanged: Chats 5, journal 1, WorkspaceApp 32 (errors/warnings combined).
  No whole-repository or whole-component clean-lint claim is made.
- Isolated preview uses actual WorkspaceApp, ChatsWorkspace, journal, Dialog and
  current CSS with synthetic data/API responses only. Checked desktop 1440×900,
  tablet 820×1180, phone 393×852: thread drafts, Tracker navigation and browser
  Back, journal Back/Forward and explicit discard, slow reply with later typing,
  lost acknowledgement followed by one displayed question, and phone history.
  No horizontal overflow; phone actions measured 44×44 px; input measured 16 px.
  Console error scan returned none. The fixture has no real AI calls or owner
  history access. The temporary server is stopped and viewport override reset.
- Browser retry deduplication is synthetic; actual server receipt behavior is
  covered by the existing coaching-request regression suite. This is not a new
  real-device or owner-session acceptance.
- Published the tested production build `dpl_DZjDsSRytQuZE3r7DDpoKSimVa8u`
  to https://orbit-coding.vercel.app. All 24 staged and 18 live page/access/
  signed-download checks pass. A 30-minute error/fatal log scan found no
  matching entries; this is a limited observation, not owner-session acceptance.
  No extension update is required. The previous deployment remains the rollback
  target. Full evidence is recorded in the work receipt.

Evidence: `work/saved-chat-drafts-2026-11-06/`. The next design checkpoint should
cover one complete Tracker → problem-journal journey before extending the new
visual system across the website. Editorial generation remains on; polishing,
interviewer mode and public-launch work retain their backlog positions.
