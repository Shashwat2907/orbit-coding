# Structured theory resources — 19 October 2026

## Working journey

Open a theory task in Roadmap or Dashboard. Its action is **Open resource**, not
Open problem. **Set up lessons** adds a learning goal, ordered article/video/course
links, optional chapters/timestamps and personal summaries, an optional example,
at least one recall prompt and optional linked practice. Existing instructions,
criteria, notes, timers, prerequisites and schedule dates remain intact.

The existing resource/title seed the first editable source; this does not extract
or invent a playlist's lessons, duration, chapters or teaching content. A default
editable recall prompt is a starting question, not a generated topic assessment.
No curriculum has been bulk-imported or rewritten in the real account.

A lesson can be opened, explicitly marked studied, and given a saved resume point.
The header resumes the first unstudied lesson, falling back to the last selected
lesson once all are studied. The next lesson does not imply a new task allocation.
Notes remain in the task journal. Recall answers save privately and are searchable
with lesson titles, chapters, summaries and source links through workspace search.
Linked practice opens its supplied problem link; its submissions and journals stay
separate. Opening or studying a lesson creates no problem/accepted submission.

Completion requires all lessons marked studied, an answer saved for every recall
prompt, the existing prerequisite, assistance choice where applicable, and an
explicit confirmation of the learning goal. The outcome is **self-reported**, with
no fabricated captured evidence IDs or automatic grade. The completed unit version
is retained. Existing task completion logic additionally rejects a stale unit
version even if a client submits an otherwise valid completion request.

Reordering preserves unchanged lesson progress. Changing a lesson's definition
clears its study confirmation; changing a recall prompt clears its answer.
Changing a completed unit's content/answers, or clearing required progress, reopens
its learning outcome for confirmation. Separate task notes do not erase progress.

## Compatibility and safety

- Learning units apply to explicitly typed theory/lesson/reading/article/video/course
  tasks. Existing labs, tests, contests and development builds keep their current
  evidence workflows. Known LC/CF/CSES problem links retain Open problem; contest
  landing links use Open contest. A theory unit cannot complete a coding task.
- The owned resources route validates bounded content, safe HTTP/HTTPS links,
  unique item IDs and references. It never fetches arbitrary supplied URLs or reads
  external playback/browsing history. Credentials embedded in links are rejected.
- Writes check the learning-unit version and task resource, then use the current
  owned workspace revision. Unrelated task notes can save concurrently. Conflicting
  unit edits remain rejected; drafts stay visible. New owner/unknown fields and
  foreign task IDs are rejected. Existing authentication/origin checks are reused.
- Resume/answer drafts keep the version they started from. A unit changed in the
  background cannot silently attach an old answer to a new recall prompt. The
  user may explicitly load the saved unit, replacing the draft.
- The existing close guard protects lesson edits, recall/resume drafts and notes.
  Failed saves retain text; independent resume and answer drafts can save in either
  order. The existing custom dropdown and mobile inspector slide are reused.
- Optional task metadata uses existing owned record storage. No schema, RLS, Auth,
  SDK, paid service, extension permission or hosting change. Backup/restore validates
  and retains learning units; older backups need no new field. Lesson content does
  not require Sheets credentials; valid imported status changes retain mirroring.

## Verification

**405 automated checks pass.** New checks cover the actual resource domain and
owned route: opened versus studied, resume points, recall gates, prerequisite and
source-version guards, no fabricated solve, selective invalidation, stale and
foreign writes, concurrent notes, persistence/reopen, background reconciliation,
search, bounded/malformed content and unchanged coding/lab/build classifications.
Native PostgreSQL-engine backup/restore preserves lesson progress, recall answers,
notes and private grants; malformed progress references are rejected.

Type checking, focused new-code lint and production website/worker builds pass.
Whole-repository lint is not claimed clean; older files retain pre-existing lint
findings. Evidence: `work/resources-{regression,types,lint,build,worker-build}.log`.

The actual TaskWorkspace/ResourceLearning components were browser-checked using
clearly synthetic data: study both lessons, save resume and notes, save recall,
confirm self-reported completion, reopen after reload, change the learning goal,
retain unaffected progress and reopen completion. A failed configuration save
retains the draft and succeeds on retry; mobile Back protects the unsaved draft.
The custom dropdown exposes a lesson-specific accessible name and dismisses by
Escape. The linked practice title and URL match. Resume and recall drafts save
independently when both are pending.

Desktop, 820×1180 tablet and 393×852 phone were inspected. Dialog content width
matches its scroll width (972/786/385px respectively); no horizontal page overflow.
Phone uses the existing Back/slide inspector, with 44px actions and wrapping source
labels. Screenshots: `work/resources-desktop.jpg`, `work/resources-phone.jpg`.
No synthetic records were written to the real account. Real-account read-only task
classification confirmed that theory tasks are distinct from labs, tests, contests
and development builds. Installed extension/voice/replay were not tested here.

## Skills and limits

Applied read-only STE and better-ui: clear evidence labels, existing controls and
palette, scoped responsive rules, explicit accessible dropdown names and retained
draft protection. No decorative animation or new design system. No actionable
UI-polish findings on these inspected surfaces. Approve this resource surface;
other pages and frame pacing were not assessed by this checkpoint.

Still separate: automatic provider/course/playlist imports, authored topic curricula,
standalone Add resource in Tracker and generic resource collections, automatic
recall grading, and the detailed development-learning workflow. Current linked
practice is an outbound source link, not automatic creation/scheduling of a problem.
Codeforces installed-device acceptance remains deferred at the user's request.
Hosting selection, public landing/onboarding and Orby interviewer mode remain later.
