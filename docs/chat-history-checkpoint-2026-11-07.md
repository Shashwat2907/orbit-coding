# Saved conversation recovery — 7 November 2026

This is a narrow Chats reliability checkpoint after Chrome voice streaming.
It preserves the current interface and the owner's graphite/porcelain palette.
It does not complete the full requested website redesign or editorial polish.

## Changed behavior

- A failed conversation read displays an explicit retry state instead of the
  new-conversation welcome. The draft remains editable. Sending, dictation and
  calls stay disabled until that conversation loads, so a failed context read
  cannot silently turn into a contextless coaching request.
- A failed refresh retains already-loaded messages. Retry reloads the same
  conversation and returns keyboard focus to its composer after success.
- Earlier-message loading has one synchronous request guard, disabled/loading
  feedback and a recoverable error. Failure preserves the current messages and
  cursor. Retry prepends earlier messages without duplicating overlapping IDs.
- Switching conversations or leaving Chats aborts outstanding initial/page reads.
  Late results/errors cannot enter the newly selected conversation. Scroll
  restoration is also scoped to the active mounted thread.
- Prepending messages restores the reading position in a layout effect after
  those messages commit. The old single animation-frame callback could measure
  before the new content rendered and leave the reader at the top. Browser
  verification reproduced that jump and then verified the corrected anchor.

No backend/schema/provider/permissions changes, additional polling, background
reads or browser draft persistence are introduced. Earlier history loads only
on request. Existing draft retention, saved context, title editing, solution
confirmation, source attribution, streamed replies and voice playback remain.

## UI decisions and skills

Read-only STE, better-ui, animate and Impeccable guidance was applied. Operate-mode
hardening preserves the incumbent visual system; historical blue/green design
notes surfaced by context loading do not supersede AGENTS.md/current tokens.
The failure state states the problem, retained draft and next action in place.
Native buttons provide keyboard semantics. Retry and earlier-history controls
have a 44px target. Error copy wraps in one column; the composer stays anchored.
The animation gate yields no new motion for routine history/retry actions:
static loading, disabled and error text communicate state without a transition
delay. Existing reduced-motion behavior remains.

The mechanical detector ran once on the changed component/CSS and flagged one
pre-existing 2px context accent border outside the changed failure/history rules.
That unrelated visual treatment is retained, not reported as a whole-page clean
audit. No skill files were changed and no new package was installed.

## Verification

- All 768 automated tests pass, with five new actual-component regressions for
  initial failure/context blocking/retry/focus, duplicate earlier-page requests
  and stale errors, retry/deduplication, loaded-message preservation on refresh
  failure, and scroll anchoring after commit.
- TypeScript and test-file lint pass. Component lint improves from 1 error and
  2 warnings to 0 errors and 3 dependency warnings; this is not a whole-repo
  clean-lint claim.
- Actual WorkspaceApp/ChatsWorkspace/current CSS ran against isolated synthetic
  APIs only. Desktop 1280×720, tablet 820×1180 and phone 390×844 showed no horizontal
  overflow and kept the composer visible. Initial read failure preserved a typed
  draft and blocked send; retry restored history and the draft. Earlier-page
  failure retained messages, and retry displayed 80 messages with the reading
  anchor preserved (phone scrollTop 4682px). Keyboard Enter activated Retry and
  focused Message Orby after recovery. No console errors were observed.
- Receipts/screenshots are in `work/chat-history-2026-11-07/`. The temporary
  preview server and agent tab were closed and the viewport override reset.

No real owner conversation, provider request, microphone, installed extension,
native iPhone keyboard or measured cloud recovery latency was used. Browser
error/slow-load behavior was simulated; the owner-device journey remains a
separate acceptance. Existing in-memory draft/full-reload limitations remain.

## Published release

Production `dpl_AyXAs9GAqjzjP7CYswzHvA6UhmVn` is READY and is the exact
build behind https://orbit-coding.vercel.app. Rollback is
`dpl_Cwoc5bz7zxRFteYZHhbWz9MMqAma`. The production build, 35 staged checks
and 30 live checks pass. Unsigned Chats requests remain protected; the Chrome
v0.8.25 code/permissions and exact approved Zen v0.8.24 artifact/feed are retained.
No extension update, re-pairing or schema migration is needed. The deployment's
30-minute error/fatal scan returned no matching records; that limited scan does
not establish long-term or owner-device reliability.
