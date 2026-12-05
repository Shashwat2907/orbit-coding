# Saved resource library — 19 October 2026

## Working journey

Open **Tracker → Resources → Add resource**. Save a title and HTTP/HTTPS source,
choose article/video/course and DSA/development, and optionally add a topic and
notes. Orbit opens the existing resource journal. Set up an ordered learning
sequence, mark lessons studied, save a resume point and recall answers, and
explicitly confirm understanding. Notes, lesson progress and completion reopen
from the saved record. Opening a source is separate from studying or understanding.

The Resources page searches title, topic, source, notes and the saved learning goal;
filters by track, source type and completion; sorts by latest saved activity; and
shows 40 items at a time with a Show more action. An empty result offers Clear
filters. A new library shows Add resource. Coding problem and contest links are
rejected here; those keep their existing workflows.

An exact normalized URL already in the owned standalone library opens an explicit
existing-resource choice. It does not replace the original title, type, notes or
learning sequence. URL query parameters and fragments are preserved: different
chapters are not guessed to be the same source. Existing roadmap lessons sharing a
playlist URL are not merged with one another or with a standalone library entry.

## Storage and boundaries

A saved resource uses an existing owned task record with validated `savedResource`
metadata, sourceRow 0, Optional scope and an empty schedule date. It has no guessed
reading duration. The existing explicitly started focus timer remains available;
its duration is user-controlled focus, not observed reading time.

- Resource records are excluded from planner fingerprints and automatic planning,
  dashboard task recommendations and the All tasks roadmap browser/count.
- An explicitly started resource focus session still appears on Dashboard.
- Collection/study/completion creates no problem, platform attempt, accepted solve,
  sheet mirror job or automatic schedule block. Self-reported understanding remains
  distinct from coding proficiency.
- Creation validates bounded fields and source URLs, rejects credential-bearing or
  executable URLs and foreign fields, uses the authenticated owner and current
  workspace revision, and enforces the existing 2,000 combined task/resource bound.
- Retrying a completed save with the same source returns the saved resource without
  another record or revision. Concurrent commits retain existing repository
  conflict protection; no response-loss retry may overwrite the first notes.
- Existing unit-version/draft safeguards and task completion checks remain in force.
  Failed creation saves retain the form. Mobile Back/desktop Close guard unsaved
  creation drafts; duplicate-source results leave the new draft unapplied.
- Backup/restore preserves source type, source URL, notes, lessons and progress.
  An empty date is accepted only for a valid unscheduled standalone record. A
  malformed marker, imported row, unsafe/problem source or normal task with a blank
  date is rejected. Old backups need no new field.
- No new table, Auth/RLS/SDK/extension permission, third-party fetch, AI request,
  hosting or paid-service change. Real account records were not used as fixtures.

## Verification

**409 automated checks pass**, including the real domain, owned route and native
PostgreSQL-engine persistence/backup path. New checks cover duplicate retries,
field/URL/limit validation, foreign-account isolation, future revision rejection,
reopening, no auto jobs, search, unchanged coding totals and plan fingerprints,
and no automatic allocations. Type checking, focused new/changed domain/API lint,
website and worker production builds pass. Whole-repository lint is not claimed.
Logs: `work/resource-library-{regression,types,lint,build,worker-build}.log`.

The actual WorkspaceApp/TrackerResources/TrackerAddResource/TaskWorkspace components
were checked in a separate local browser fixture with clearly labeled sample data:
add article/course, select custom type and track, failed save → retained draft →
retry, duplicate-source warning → open original with notes/progress unchanged,
mobile Back draft guard, lessons/recall/resume persistence after reload, explicit
self-reported completion, search/filter empty state and clear-filter recovery.

Inspected 1280×900 desktop, 820×1180 tablet and 393×852 phone. No horizontal page
overflow; mobile resource detail uses the existing full-height Back inspector.
Controls remain custom and resource rows wrap. Screenshots:
`work/resource-library-desktop.jpg`, `work/resource-library-phone.jpg`.
The app and existing worker were rebuilt/restarted; anonymous API access remains
blocked. Installed extension/voice/device synchronization was not retested here.

## Skills and remaining scope

Read-only STE and better-ui guided clear labels, retained palette/components,
custom dropdowns, draft/error recovery, scoped responsive styling and instant
filter feedback. No decorative entrance animation or broader redesign added.
No actionable UI-polish findings remain on the inspected resource surfaces.
Approve this checkpoint; other product surfaces/frame pacing are not assessed.

The library is standalone collection, not course extraction or generated teaching
content. Named resource collections, archive/removal, source/title metadata editing,
provider/playlist import, authored curricula, automatic recall grading and detailed
development-learning workflows remain separate. Roadmap theory units stay in
Roadmap; adding their source to Resources deliberately creates a separate study
record. Codeforces installed-device acceptance remains deferred at user request.
Hosting selection remains paused; landing/onboarding and interviewer mode are later.
