# Core workflow acceptance — 7 November 2026

The owner prioritizes complete personal workflows and asks for a written feature
contract before implementation. Zen/Safari updates and voice latency are deferred.
UI research is a reference-selection exercise; no redesign is authorized by merely
choosing candidates. Keep editorial generation on and polishing deferred.

## Order

1. Task work: open → focus → notes/steps → finish or complete → reopen.
2. Tracker/journal: genuine or manually tracked problem → correct identity and
   verdict/source → filters → journal → editable notes/replay → reopen.
3. Revision: bookmark/list → preview slots → accept → complete recall → reschedule.
4. Dashboard/Roadmap: selected date/track, current focus, completion and safe
   scheduling/undo consistent across views.
5. Saved chats and learning evidence: correct problem/thread, preserved drafts,
   failures/retries and clear evidence versus inference.

Each feature receives its own contract, complete journey checks and documented
limits before moving to the next. Existing behavior is audited, not rebuilt.

## Feature 1: task work and focus completion

### Entry and display

Dashboard and Roadmap open the selected task by ID. Its title/resource, criteria,
steps, notes, prerequisite, linked accepted submissions/commits and matching focus
must refer to that task. A focus timer is optional and distinct from observed
browser solve/reading/editing time. Unavailable evidence is visible as unavailable,
not represented as no activity or verified understanding.

### Focus

Start only a ready, unfinished task; at most one open focus in the workspace.
Pause accrues elapsed time once; resume accrues only its new running interval.
Finishing records elapsed or explicitly entered time once, assistance and optional
reflection. It must not complete the learning outcome or create a submission.
Task notes/steps supplied with a finish must persist with that finish atomically.
A replacement/closed session cannot receive a stale reflection.

### Notes and completion

Notes and instruction checks save only on explicit action. A failed or delayed
request retains input; a late success must not close/discard newer typing.
One local action runs at a time. Changed task fields reject a stale overwrite;
unrelated workspace updates may be retried only with original field/session guards.

Completion requires criteria confirmation and completed prerequisites. DSA records
independent versus assisted explicitly. Captured completion needs current eligible
linked evidence; uncaptured work requires explicit self-report. Resource completion
requires the current unit's lessons/recall answers and remains self-reported.
Accepted code is not automatically independent understanding.

Confirming completion saves task notes/steps/outcome and its matching focus end/
reflection in one commit. It preserves the planned date and unrelated tasks/timers.
Already completed outcomes and repeated focus finishes must not overwrite evidence,
reflection or time. Failed commits must leave every part unchanged.

### Recovery and acceptance

Errors are visible in the task, not only behind its dialog. Drafts survive failure
and guarded retry while the task is open. Dismissal warns before discarding input.
After acknowledged saves, reopen shows the saved outcome/notes and ended focus.
Desktop, tablet and phone controls remain usable without horizontal overflow.
No fake task outcome or provider request is written into the owner's live data.
Browser reload/process termination persistence is outside current in-memory drafts.

During a pending finish/completion, assistance/reflection controls are locked to
the submitted turn; notes and steps remain editable and a later acknowledgement
keeps newer drafts open. A remotely closed focus exposes any unsent reflection
for explicit transfer into task notes. Stale task fields are shown for review;
keeping local or saved notes/steps is an explicit user choice.

## Feature 2: Tracker and problem journal — 8 November checkpoint

### Identity and entry

Tracker lists each canonical platform problem once. Manual tracking does not invent
a submission, accepted verdict, source snapshot or independent mastery. Filters,
latest-solved ordering and pagination must retain their meaning after refresh.
Problem rows open that problem; submission rows and deep links select that exact
submission, including one outside the first loaded history page. Conflicting manual
links remain saved separately and cannot borrow another problem's history.

### History, code and timing

History is newest first with stable identity and no duplicate rows. Loading earlier
attempts extends that same history once. Refresh retains the viewed range and
selection. A superseded request cannot change code, timing, findings, errors or
pagination for the current selection. Failed loads keep the previously loaded range
and offer a retry. Fresh history supersedes an older in-flight pagination response.

Submitted code and comparison must belong to the selected attempt. The recorded
comparison reference takes precedence; a missing source/reference is explicitly
unavailable, never an invented empty source or replacement comparison. Recorded
verdict, assistance, generated interpretation and demonstrated recall stay distinct.
Active editing, estimated problem work and elapsed time retain their separate
definitions; missing capture cannot be reconstructed from submission timestamps.

### Edits and replay

Notes, topics, difficulty, bookmarks and editorial edits use the existing guarded
save paths. Failed saves retain drafts; newer typing survives a late success;
remote changes require review before replacement. Reopening shows acknowledged
saves. Existing in-memory note drafts survive journal dismissal/navigation as
specified by the draft store; browser termination durability is not promised.

Replay shows recorded editor states for this problem and the chosen editing period.
When linked to a submission it stops at that submission's cutoff. Other recordings
are labelled as such. Play, pause, seek, restart and loading additional events must
not invent intermediate typing. Missing/expired source, timing-only recordings and
gaps have distinct explanations. An append failure must allow a retry without
discarding previously loaded replay states.

### Acceptance boundary

Check the real components with isolated records on desktop, tablet and phone;
exercise delayed/out-of-order replies, repeated clicks, failed reads, missing code
and old selected attempts. Reuse identity, filters, mutation and replay integration
tests. Keep existing request cadence; add no polling or bulk owner-history reads.
Do not write synthetic progress or provider jobs into the owner's workspace.
Editorial content polishing, voice, browser-extension releases and the wider UI
redesign are explicitly outside this checkpoint.
