> Archived design exploration. On 5 December the owner chose the deployed Dashboard. The current decision and checklist are in the [project review](orbit-review-2026-12-05.md).

# Light-first Dashboard redesign — 9 November 2026

Local review checkpoint, not published. Supersedes the rejected 8 November local
visual direction. The functional production release is unchanged.

## What changed

- One full-width focus workbench gives the current task, timer and Resume/Start
  action priority. State and completion distinctions remain visible.
- Actual saved task notes sit alongside the task on a ruled reading surface. The
  note action opens the existing editable task workspace. When notes are absent, actual completion criteria replace them. No note is invented.
- Orby explicitly receives the displayed task from the workbench, even without an active session or after another saved/extension context. Existing contextual drafts remain separate.
- The agenda is compact: date/track filters scope real time blocks and available
  windows. Recovery/revision is alongside it rather than below a large card stack.
- Focus/planning totals and imported activity are lower supporting information.
  Their definitions and source-coverage controls remain available.
- Light mineral workspace, ink navigation/focus region, apricot primary focus
  control, Manrope UI and Fraunces task/Today type. Texture belongs only to notes.
- Compact tablet rail and phone bottom navigation preserve named controls. Keyboard
  focus, custom scrollbars, reduced motion and 44px phone date/control targets remain.

Page jobs and the subsequent order are documented in
[page purpose map](workspace-page-purpose-2026-11-09.md). Other page bodies are not
redesigned in this checkpoint. Dark mode has a fallback, not final visual sign-off.

## Verification

- 830 existing tests pass; TypeScript passes. Focused TodayWorkspace lint passes,
  with the repository's existing set-state-in-effect rule excluded.
- All hooks and data derivations preceding rendering are unchanged from the
  previous checkpoint. No extra workspace reads or provider requests were added.
- Sample-data browser: Start focus, Resume, Pause; day/track filters; Back to today;
  task notes open with saved text; contextual Orby; availability dialog; timing and
  source disclosures; empty roadmap; accepted-but-learning-check-remains state.
- Layouts inspected at 1440, 834, 390 and 745px. No page-level horizontal overflow
  observed at tablet/phone; the tablet avatar and available-window layout were fixed.
- Checked text contrast pairs range from 5.17:1 to 13.44:1.
- Fresh review identified and fixed explicit Orby context binding, duplicate no-note fallback, and connection-error text contrast (now 6.45:1). Targeted browser checks cover fresh and retained context.
- Four release-packaging tests pass after adding the page map/checkpoint to the archive.
- One detector pass reports 47 advisory old-token differences and no hard findings.
  New source-derived design documentation replaces those obsolete token references.

## Evidence and limits

Preview: http://127.0.0.1:5215/?view=dashboard&state=paused&preview=light
It renders the actual application components with explicitly labeled sample data.
It makes no owner-account, database, AI, capture or device-sync claims. Task evidence
endpoints outside the fixture can show unavailable; that is a preview limitation.
Phone full-page captures place the fixed navigation at the viewport boundary;
viewport captures provide the authoritative initial phone framing.

Fresh finish review and final source-derived design documentation close this
checkpoint. Owner acceptance is still required before extending this design to
other page bodies or publishing it.

## Independent review disposition

SHIP for the local light Dashboard implementation. The reviewer scored all three
listed fixes resolved, using updated source and four targeted captures. This is
not owner acceptance or certification of hosted persistence, extension capture,
all failure/long-content states, dark-mode polish or other page bodies.

Source-derived docs/DESIGN.md and the v2 .impeccable/design.json are now updated
and validated. Ten component examples document the implemented system. Skills
folders were read only. The sample preview remains available for owner feedback.
