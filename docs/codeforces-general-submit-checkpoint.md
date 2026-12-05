# Codeforces general Submit recording — 19 October 2026

## Observed failure

The user tested `https://codeforces.com/problemset/submit` on installed v0.8.11,
with problem **2276E** selected/entered. A read-only backend check found one earlier
Codeforces reading event for **2275A**, with 5,000ms engaged and zero editing time.
There were no source/timing/replay associations on the 59 historical attempts.
That single reading event is not successful recording of the requested 2276E work.

The current source also did not resolve `/problemset/submit`: it recognized direct
problem, contest/Gym submit and exact submission-row routes only. Its general-form
context returned null, so telemetry did not record the editor. The agent's separate
anonymous Codeforces preview could not access the authenticated Submit form and
redirected home; it was not used as proof of the user's actual DOM or installation.

## Fix and package

v0.8.14 recognizes explicit general Submit problem-code fields, combined selected
codes or separate contest/index fields. It validates an unambiguous problem code,
normalizes the index, chooses the Gym route for Gym/mashup IDs, and reads the form
again at each capture pulse. Changing the selected problem on the same URL starts
a new recording episode; clearing or invalidating the explicit problem field stops
recording instead of borrowing previous context. Source code, unrelated headings,
query parameters and stale previous-page titles are not parsed as a problem code.

The exact verified submission-row fallback now also preserves a Gym link's venue.
On an unresolved general Submit form, a paired extension displays a concrete
choose-a-valid-problem-code message once, rather than silently appearing healthy.
Existing privacy scope, replay toggle, source size limit, timing clock, pairing,
queue ownership and permissions remain unchanged. No statement/code from the
device check was sent to AI, and no real coding submission was made by the agent.

The local ZIP was rebuilt and verified from the actual localhost download: version
0.8.14, hash matching the local artifact and the updated context script present.
All 19 packaged scripts pass Chromium UTF-8 and JavaScript syntax validation.
No website restart, server schema change or new extension permission is required.

## Verification and limits

- **427 tests pass**; type checking, focused lint and `git diff --check` pass.
- Regression cases cover the user's 2276E general-form identity, lower-case/index
  normalization, same-URL selection changes, blank/invalid fields, no borrowing
  stale contest fields, and general-form/submission-row Gym identities.
- An integrated test runs the actual context and telemetry scripts with a
  simulated form/editor. It records a checkpoint plus changed source, verifies
  playable replay with two source states, captures 5,000ms foreground editing and
  engagement, starts a separate episode for a changed problem and stops on an
  empty field. This is script behavior, **not installed-device acceptance**.
- No visual redesign was introduced; only recording logic and its existing popup
  health message changed. Physical browser/editor, CodeMirror/file-upload behavior,
  real replay/timing and final submission association remain unverified.
- Instrumented worker ticks continue to show successful completions interspersed
  with busy/rescheduled waits, with no recorded failures in the inspected tail.
  This does not establish sustained hosted operation or resolve every wait cause.

Evidence: `work/cf-submit-fix-{tests,regression,types,lint,package}.log` and the
private `work/codeforces-capture-baseline.json`. Attached STE skill used for clear
instructions and evidence limits; the skills folder was not changed.

## Required device follow-through

Download the new ZIP, extract it and replace files inside the existing loaded
extension folder. Keep that installation so its queue and pairing are retained.
Reload Orbit in Arc's Extensions page. Save any unsaved source before refreshing
Codeforces, then confirm v0.8.14/Paired/replay-on. On the general Submit form, enter
2276E and edit in its browser editor for about 30 seconds with Orbit website tabs
closed and backend running. Check recording before proceeding to a normal genuine
submission. Pair again only if the popup requires it. Do not portray old source,
file-upload work or local IDE activity as measured browser solve time.
