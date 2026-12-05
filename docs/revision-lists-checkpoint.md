# Personal revision collections — 18 October 2026

## Working journey

Tracker now has a **Revision lists** tab. Create a private named list, add tracked
LeetCode/Codeforces problems, edit a per-problem reminder, reorder items, search and
filter by platform or actual recall state. Rename a list or edit its description.
Archive and restore lists without deleting their items. Removing an entry offers
undo with its reminder and position. Problem history and solve counts are unchanged.

Tracker rows have a separate bookmark button. Each problem journal also has a
**Save to a revision list** section, so recent submissions that open their journal
use the same control. A problem can belong to several lists. References use a
canonical problem identity rather than copying attempts, notes or editorial code.
Missing records remain labeled; a mismatched reused ID cannot open another problem.

Lists are searchable through the existing workspace search. Named list links open
Tracker's list view; the `tab=lists` query also opens that tab directly. The selected
list does not imply a due date, mastery claim, accepted solve or compulsory task.
Existing due/upcoming/completed recall tasks are labeled and can be opened.

## Storage and concurrent editing

Use the existing owned JSONB workspace metadata and optimistic root commit. This
adds no schema, Auth, RLS, secret, SDK or paid-service change. Collection edits have
per-list versions: unrelated background progress can advance the workspace without
invalidating a list edit; a changed selected list fails safely. Background merge
preserves the current collections. Limits: 50 lists including archives, 200 items
per list and 2,000 memberships overall. Normalize to separate records if measured
usage requires more capacity; this is a bounded private-pilot design.

Backups validate list/item shapes, limits and uniqueness, accept older backups
without lists, and retain lists/reminders on export and restore. Native recovery
archives already include root metadata. Existing account and origin checks wrap
the new route. No arbitrary owner ID or external target is accepted from a client.

## Verification

- 362 regression checks pass, including native Postgres-engine route persistence,
  stale-edit rejection, foreign-owner/list/problem rejection, canonical duplicates,
  missing references, background merge, search and backup/restore with private
  grants preserved. Manual collections create no attempt, solve, task or AI job.
- Focused type/lint checks and production web/worker builds pass.
- Isolated browser checks use the actual components and synthetic records: create,
  add LC/CF, reminder save failure with retained text, retry, reorder, reload,
  custom dropdown keyboard selection, rename, archive and restore. Desktop,
  820px tablet and 393px phone layouts are inspected separately from real Auth.
- The full Tracker phone check identified clipped tab labels after adding the
  fifth tab; the tab group now wraps within its available width with 44px targets.
- Reminder drafts use the shared Dialog/mobile slide. The editor survives changes
  to the underlying list or entry, retains stale drafts for comparison, and offers
  an explicit close/discard choice. Failed requests do not clear user text.
- No demonstration list was written to the real account. A fresh signed-in Arc
  save/reload journey remains user acceptance, not a claim from synthetic data.

## Skill decisions and UI review

Applied read-only `ste` and `better-ui` from `/Users/shashwat/vscode/Skills`, and
reviewed Supabase's existing [JSONB guidance](https://supabase.com/docs/guides/database/json). The changelog markdown fetch was
unavailable; no Supabase API/schema behavior changed. Use the current palette,
shared custom select and dialog/mobile slide, existing motion, and labeled static
feedback. No redesign or new decorative animation system was introduced.

| Severity | Location | Before | After | Why |
| --- | --- | --- | --- | --- |
| Medium | `app/globals.css` tracker tabs | A fifth tab clipped the last label on phone | Tab group wraps within the available width | Every tracker section must remain reachable |
| Medium | `components/RevisionLists.tsx` reminder editor | An inline form could disappear when its entry changed remotely | Independent guarded editor retains draft and saved baseline | A background update must not erase unfinished work |

Approve the inspected collection surfaces. Physical-device keyboard behavior and
new motion frame pacing are not verified; this checkpoint does not claim to solve
existing Orby motion defects.

## Boundaries and next work

This checkpoint delivers personal bookmarks/lists. Selecting bookmarks into a
capacity-aware recall proposal, reusing suitable slots, accept/adjust/reject/undo,
and completing a new recall while retaining the list are still the next scheduling
part of the broader revision feature. Existing roadmap completion checks remain.
Evidence-backed review improvements and full real Codeforces acceptance follow.
Structured theory/resource lists, development discovery, 3D landing and interviewer
mode remain later. Hosting decisions remain paused.

The user approved moving the knowledge-graph dashboard from port 5173 to 5175.
The replacement serves the identical graph and rejects unauthenticated data reads.
Orbit is restored on localhost:5173 with its original configuration and device
pairing unchanged; the temporary 5174 preview is stopped. The existing unpaid
background worker is resumed for the single verified account and has completed
pending work without a reported failure. No hosted resource was created and no
extension package changed in this checkpoint.

Final browser checks also confirm the shared reminder editor protects unsaved
text on close, retains its draft after a simulated failed request, saves on retry,
and restores the saved reminder after reload. These checks use synthetic records,
not the real account. Preview: `work/revision-lists-desktop.jpg`.

18 October follow-up: selected problem bookmarks can now be scheduled through a
capacity-aware preview. See [scheduling verification](revision-scheduling-checkpoint.md)
for approval, adjustment, dismissal, undo and remaining live acceptance boundaries.
