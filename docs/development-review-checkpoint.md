# Development evidence review — 19 October 2026

## Scope and working journey

This checkpoint repairs the existing commit → outcome → reflection journey. It
**does not define the deferred full development-learning product** or claim that
commits establish proficiency.

Open **Tracker → Development**. Search recorded commit messages, repositories,
file names, hashes and reflections; filter by repository and linked/unlinked
status. Forty results are shown per page, with Previous/Next and a matching count.
The query uses the complete owned retained history, beyond publicState's 100-record
preview. Unrelated workspace updates refresh the current page without resetting
its filters or offset. The page names recorded activity explicitly; it does not
claim complete upstream GitHub history.

Open a commit to inspect changed-file snapshots and choose a development build or
exercise. Word-overlap suggestions remain suggestions; none is selected as an
asserted match automatically. Theory/resource tasks stay in their study workflow
and are excluded from commit-link suggestions and development-build outcome counts.
Linking a commit never completes a task or creates a coding solve. **Open learning
task** shows the existing criteria and linked commit, with explicit completion left
to the learner.

Each commit now keeps a **separate reflection for each linked outcome**. Choosing
a second outcome starts its own reflection; reopening and switching outcomes
restores the saved text. Earlier shared reflections remain intact and are labeled
when shown as the legacy fallback. Saving such a reflection creates an explicit
per-outcome copy, rather than overwriting the shared historical text.

## Drafts, concurrency and storage

- Unsaved text disables outcome switching and provides Save/Discard actions.
  Close/phone Back protects the draft. Failed saves retain text and support retry.
- The request confirms the selected link's saved state and reflection, checks the
  current owned state, then uses the current workspace revision for the guarded
  commit. Another device's change to that same reflection rejects the stale save.
  Unrelated links/notes remain mergeable because they are not rewritten by this
  operation; simultaneous database commits still retain repository conflict checks.
- A conflicting draft stays visible. Loading the saved change requires an explicit
  second action to replace that draft. Same-content response-loss retries create no
  duplicate link, write or mirror job.
- A reflection edit does not add another evidence URL or update task status.
  New evidence queues a sheet mirror only for a real imported task row, never for
  a local record. The earlier reflection, source snapshot and task notes remain.
- Saved snapshot failure keeps commit/file metadata visible, labels the missing
  text and offers Retry. Missing provider text is not presented as a full diff.
- Native owned record storage retains the bounded per-outcome metadata without a
  new schema, Auth/RLS change, provider credential, permission or external API.
  Backup/restore validates link shape, unique bounded targets and references, and
  preserves reflections and current private grants. Old backups still load.
- Workspace and activity search include the separate reflections. No new AI request,
  GitHub write, IDE observation, deployment or paid service is introduced.

## Verification

**414 automated checks pass.** New tests exercise independent/legacy reflections,
stale-save rejection, retry idempotence, concurrent independent links, imported
versus local mirror behavior, theory/coding/foreign exclusions, full retained-history
filtering/paging and bounded inputs. The actual owned API and PostgreSQL-engine
repository check persistence, account isolation, snapshot ownership and fallback.
Native backup/restore retains the reflection and rejects unresolved targets.

Type checking, focused lint and website/worker production builds pass. Whole-repo
lint is not claimed. Logs: `work/development-review-{regression,types,lint,build,
worker-build}.log`. The final app/worker are restarted on the existing local ports;
anonymous development reads/writes remain blocked by the existing auth boundary.

The actual WorkspaceApp/DevelopmentWorkspace components were browser-checked in
an isolated fixture with 125 clearly synthetic commits: expand a diff, explicitly
choose two outcomes, save independent reflections, reload and revisit each; protect
a close draft; retain a failed-save draft and retry successfully; reject a conflicting
save, retain local text, explicitly replace it with the saved change; open the linked
learning task without completion; search a file in commit 121; and page forward/back.
No sample records were written to the real account.

Desktop 1280×900, tablet 820×1180 and phone 393×852 layouts were inspected. Page widths
match their available viewports; dialogs are 980/796/393px wide. Tablet/phone stack
the review columns, and phone uses the existing full-height Back inspector.
Screenshots: `work/development-review-desktop.jpg`, `work/development-review-phone.jpg`.

Read-only STE and better-ui guided explicit evidence labels, existing custom
controls/palette, draft/error recovery, scoped wrapping and the usable stacked
review layout. No new decorative animation or broader redesign. No actionable
UI-polish findings remain on the inspected development surfaces. Approve this
surface; other product motion/frame pacing was not assessed.

## Remaining acceptance and limits

Live GitHub repository synchronization, private-token access and a real imported
commit round trip were not reverified. Existing provider import still samples the
latest five commits in up to five selected repositories; this checkpoint makes
**retained** history accessible, not a complete GitHub backfill. Database-indexed
activity filtering and richer source-coverage reporting remain scaling follow-ups.

The full theory → exercise → project-milestone → test/explanation product, manual
project creation, IDE integrations, unlinking/reassigning completion evidence and
automatic reasoning assessment remain deferred discovery. No automatic proficiency
score is inferred from a reflection or commit count. Codeforces device acceptance
remains deferred at user request; hosting choice is paused. Landing/onboarding and
Orby's interviewer mode remain later work.
