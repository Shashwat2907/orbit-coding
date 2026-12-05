# Journal notes and draft protection — 5 November 2026

## Behavior

A clean note editor now adopts newer saved notes from the workspace. If a draft
is dirty, incoming changes preserve both its text and original save baseline.
The editor shows the newer saved note for review; the owner can choose that
version or explicitly replace it with the draft. Replacement still checks the
reviewed baseline on the server, so a further intervening edit cannot be silently
overwritten. Missing note baselines are rejected, including direct API writes.

Failed or rejected saves retain the draft. Duplicate save clicks submit only
once. Typing while a save is pending keeps the later text unsaved; the successful
response confirms only the text actually submitted. A pending save cannot be
dismissed through the journal's discard button. Save success removes an obsolete
close prompt. Notes over 10,000 characters stay visible with an explanation and
cannot be submitted; valid notes can be intentionally cleared.

The journal registers a standard browser-leave warning while notes or the
existing topic/bookmark/editorial/difficulty drafts are dirty. The warning is
removed when clean or unmounted. Browsers decide whether to show this native
warning; OS termination/mobile lifecycle behavior is not guaranteed. Unsaved
notes remain in the current journal, not a new automatic local/cloud draft
store. Explicit discard or forced termination is not draft recovery.
Internal browser-back/route unmount is not intercepted by this component-local
close guard; shared navigation/draft recovery was added on 6 November in the
[saved-chat checkpoint](saved-chat-drafts-checkpoint-2026-11-06.md), using
workspace memory rather than browser/cloud persistence.

## UI and scope

Preserve the restored graphite/porcelain/amber system. Conflict review uses body
text with preserved whitespace, a bounded scroll region and normal existing
buttons. Phone note text is 16 px, correcting a later rule that overrode the
previous phone size. No added motion on typing or automatic destructive merge.
Read-only STE, better-ui and Impeccable hardening guidance applied. No changes to
the skills folder, authentication, providers, schema, polling or extension build.
Editorial generation stays on; editorial polishing remains deferred.

## Verification

- Nine tests execute the actual journal component with controlled hooks and save
  responses: clean sync, dirty conflict, guarded replacement, null/rejected save,
  retry, typing during save, duplicate suppression, explicit saved-version/empty
  choice, standard leave-warning lifecycle and over-limit retention.
- The existing native Tracker route/storage integration now also checks missing
  baseline rejection, stale baseline rejection, successful save, stale second
  writer and intentional clear/restore. Disposable storage only.
- Full automated suite: 700 passed. Type check passed. Changed API/test lint
  passed. The journal retains one pre-existing `react-hooks/set-state-in-effect`
  finding in its unchanged history-refresh effect; before/after lint comparison
  confirms no new findings. It is not reported as a clean whole-file lint pass.
- Current component/CSS isolated preview: 1440×900 desktop, 820×1180 tablet,
  393×852 phone. Clean external update, failed save, close guard/keep editing,
  reviewed replacement, saved reopen/reload, delayed-save later typing and
  choosing the saved version passed. No document/dialog/note/conflict horizontal
  overflow at these sizes. Phone input measured 16 px; conflict actions/summary
  measured 44 px tall. Console error scan returned none.
- Saved reopen/reload uses isolated fixture persistence. Real persistence and
  concurrency use the native route/storage test above. No real owner notes or
  progress were changed. Installed Safari/Zen native leave prompts and owner
  acceptance remain unverified; the event registration/cleanup is regression
  tested. The isolated preview server is stopped.
- Released to https://orbit-coding.vercel.app as
  `dpl_F4e9VTqW9ZXLqhmGW62RfFkieQ6V`; canonical alias verified. Production
  build, 23 staged checks and 18 live access/download/browser checks passed.
  The scoped 30-minute error/fatal log scan returned no records. This limited
  scan does not establish owner acceptance or guarantee future reliability.
  No extension update is needed.

Evidence: `work/journal-notes-2026-11-05/`. Next: saved chats, thread selection and
composer draft/failure checks. The full website redesign remains separate.
