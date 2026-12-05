> Archived design exploration. On 5 December the owner chose the deployed Dashboard. The current decision and checklist are in the [project review](orbit-review-2026-12-05.md).

> Superseded: the owner rejected this local visual direction. See the 9 November light-first checkpoint.

# Shared workspace and Dashboard redesign — 8 November 2026

## Agreed scope

The owner selected Brilliant typography/personality and Linear workspace simplicity,
and confirmed: resume the current task first, then show today's plan. Oryzo-style
continuous camera motion belongs to the later landing-page pass. This checkpoint
changes the shared navigation/header and Dashboard composition, not the entire app.

## Implemented

- Open full-height app surface replaces the inset framed workspace.
- Compact sidebar, quiet header/search, account anchored at bottom left; existing
  setup, preferences, export and private-workspace actions retained.
- Locally hosted Fraunces for the single expressive page heading; Manrope for work
  and controls. Font licenses are present beside the assets.
- Current task and focus controls lead; compact date strip now belongs to Day plan.
- Contextual Orby entry opens the existing command conversation with current task
  context. Time, captured activity, recovery and revision remain distinct.
- Desktop two-column workspace; compact named icon navigation on tablet; stacked
  phone layout with existing bottom navigation. Dark and light themes preserved.
- One 240ms CSS entrance (opacity/6px displacement), fast hover/press feedback,
  anchored selection retained, displacement removed for reduced-motion preference.

No APIs, schema, authentication, data transfer cadence or scheduling rules changed.
All actions use the existing handlers. Skills folder remains read-only.

## Verification

830 existing tests passed after the presentation work; TypeScript passes. The
Dashboard component's focused lint passes with the pre-existing effect-state rule
excluded. No tests were added merely to mirror visual markup.

Actual WorkspaceApp and TodayWorkspace were bundled with current CSS against
labelled synthetic data. Checked resume/pause, track filter, selected date/back to
Today, task details, Availability, Orby active-task context, theme switching and
Tracker/back navigation. Checked empty roadmap and learning-check states. Some
unrelated fixture endpoints intentionally return unavailable; no owner's records,
real provider calls, exports or completions were changed in this review.

Final screenshot matrix in `.impeccable/review/`: desktop.jpg, desktop-light.jpg,
tablet.jpg, mobile.jpg, mobile-light.jpg, user-745.jpg, empty.jpg and learning.jpg.
Desktop 1440×1000, tablet 834×1112, phone 390×844, narrow/user width 745×1028.
No observed horizontal document overflow. Full-page phone captures include fixed
bottom navigation at the original viewport edge; that is a capture artifact.

Independent finish reviewer found one material issue: hidden tablet nav labels
needed accessible names. Added aria-label/title, preserved aria-current, rebuilt
and recaptured the same matrix. The reviewer scored that fix resolved, disposition
ship at this local checkpoint. Full report in
`work/workspace-redesign-2026-11-08/finish-review.md`.

This is a local design preview only. Physical-device feel, long-running motion
performance, the real signed-in workflow and hosted rollout are not certified.
The local preview remains on port 5215 for owner review; live Orbit is unchanged.

## Next after owner feedback

Apply the agreed design language to Tracker/problem journal, then Roadmap/Review,
Chats/Profile and setup. Keep each as a separate complete reviewable checkpoint.
Landing/auth redesign is separate, with the chosen continuous-camera story.
