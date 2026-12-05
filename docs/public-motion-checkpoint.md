# Public landing flow — 21 October 2026

This presentation checkpoint replaces the rejected ribbon and slideshow design.
The user requested a distinctive hero, less repetition, continuous motion, the
existing improved typography, and hover feedback on the closing Orbit wordmark.

## Current implementation

- Retained the locally hosted Manrope variable typeface and its license, warm-white
  text, graphite surfaces and restrained copper accents.
- Replaced ribbon geometry with a single GPU point field around Orby. Waves bend
  toward the pointer, and greeting feedback ripples through the field. The camera
  follows scroll gently. Pixel ratio is capped at 1.25; rendering pauses offscreen
  and when hidden. Reduced motion and a static WebGL fallback remain supported.
- Replaced the pinned, swapping product frames with one continuous problem journal:
  captured code, the turning point, and personal revision. All three remain in
  normal reading order. One progress thread and a damped perspective transform tie
  the journey together without intercepting scroll.
- Removed the chapter counter/buttons, concept map, privacy vault, extra frame
  decorations and closing swirls. Privacy is now a concise row beside Orby's story.
- The closing wordmark is a signup link. Nearby letters lift and warm as the pointer
  travels across them; springs settle on leave. Fine-pointer gating, visible keyboard
  focus and reduced-motion alternatives preserve access without hover.
- Existing word reveals, CTA press feedback, and Base UI FAQ height/opacity
  transitions remain. Removed the unused ProductFrame component and obsolete CSS.
- No changes to workspace tracking, authentication actions, account policy or data.
  Signup remains gated until the configured public authentication provider is ready.

## Skills and motion choices

Used the project’s read-only animate, better-ui and STE instructions. The journal
uses a duration .5 / bounce 0 spring for continuity, with a stable central reading
range. Letter proximity affects transform and opacity rather than layout. The FAQ
is the intentional measured-height exception. Reduced motion removes camera and
letter travel. No skill files were modified.

## Verification

- Type checking, focused ESLint, production build and whitespace checks passed.
- Preview rendering reached the new hero with no reported browser errors/warnings.
- Inspected the continuous journal, 393px mobile layout, expanded FAQ, and closing
  wordmark. The 393px page had no horizontal document overflow.
- At 320px, inspected the wordmark’s copper hover response and successfully followed
  its link to the existing signup page. No account was created.
- These checks do not establish smoothness on every GPU or Arc installation. Full
  reduced-motion/device performance testing was not repeated in this checkpoint.
- Final production preview inspection on port 5173 passed after the tab was reopened.
  Checked the 320px hero, 820px tablet hero and continuous journal, FAQ opening and
  closing, and restored the normal preview size. The renderer reported ready,
  paused offscreen, and the tablet document had no horizontal overflow. Browser
  logs reported no errors or warnings during these checks. Screenshot:
  `work/landing-flow/verified-hero.png`.

Release packaging includes the new component and typography assets, and excludes
private configuration. Deployment and public authentication configuration are
separate remaining launch tasks.

## Follow-up: purposeful arrival and real product preview

The next requested pass adds a 1.4-second hero camera arrival with opposing
headline masks and a soft light sweep. CTA content follows in a short staged
sequence; no overlay delays reading, navigation or signup. Scroll titles now use
section-specific wipe, opacity emphasis and opposing-line assembly instead of one
identical word entrance everywhere. All have reduced-motion alternatives.

The generic timeline illustration is replaced by an unfolding sample of the actual
ProblemWorkspace views: Attempts, Insights and My editorial. Labels, attempt rail,
comparison toggle, counts, insight evidence and editorial toolbar follow the live
components. The demo reuses diffLines, LearningResponse and PlatformIcon. Its sample
controls operate locally, are clearly labeled, and never fetch or mutate learner
records. Selecting attempts, full-code comparison, editing and saving a sample
were exercised in the browser. The marketing fold is a perspective transform on
these actual views; the content remains in natural reading order.

The Base UI accordion stays mounted for reversible open/close transitions. Its
measured height transitions in 250ms, opacity in 200ms, with a translating answer,
plus rotation and an active accent line. Browser inspection confirmed the measured
panel height and transition after expansion.

The requested first-sign-in interactive setup is recorded under Build next in
completion-backlog.md, with skip/resume, real control highlighting, optional AI
setup and explicit capture consent. It is not implemented in this visual pass.

Follow-up verification: type checking, focused lint and production build passed.
Checked the sample at desktop, 820px tablet, 393px phone and 320px narrow widths.
Fixed headline mask clipping at 320px and confirmed no horizontal document overflow.
Confirmed the rebuilt main preview serves the new arrival and journal. Saved proof
at `work/landing-unfold/journal-preview.png`. No console errors/warnings appeared
in the inspected development preview. Arc motion feel and reduced-motion device
behavior remain unverified; the reduced-motion code paths are present.

## 22 October — continuous environment and reliable character entrance

Scope: landing presentation only, following rejection of the raised journal cards and isolated particle scene. Applied the read-only animate, better-ui and STE skills. Reference inspected visually: https://openai.com/index/gpt-6-astra/ (luminous points and depth; no copied assets).

- The marketing character renderer is imported with its parent rather than requested as another lazy chunk. The landing mounts it eagerly; its entrance starts only after the renderer reports its first successful frame. The existing accessible fallback remains available if WebGL fails. The in-workspace/extension character is unchanged.
- A single fixed canvas creates an opening camera pullback and a scroll-responsive particle environment from hero through footer. It reuses a glow sprite, caps resolution, pauses when hidden, and draws a static composition for reduced motion. Removed the duplicated local Three.js particle field.
- Removed raised journal leaves, their tilt transforms, and the companion frame's raised outer shell. Kept the actual diff renderer, attempt selection, editorial preview/edit controls and product terminology.
- Removed the FAQ's amber stripe and open-state color; preserved measured expand/collapse and icon motion.
- Kept the requested first-sign-in walkthrough in the build-next backlog.

Verification: TypeScript, focused ESLint, production build and scoped whitespace checks pass. Browser checks at 1280px, 828px and 393px: character reaches ready state, no page horizontal overflow in measured layouts, attempt selection changes code, editorial edit opens, FAQ expands, offscreen character pauses. Production localhost:5173/welcome has no captured browser warnings/errors. Initial fallback and subsequent rendered model both observed. Screenshot: work/landing-atmosphere/hero.png. Reduced-motion/hidden-page branches reviewed in code; not a claim of measured performance on every device or an Arc device acceptance test.

## 22 October — particles explain the learning loop

Applied the read-only animate and better-ui skills to marketing explanation: the visitor follows one problem from a submission to understanding and revision. The chapters now lead with the learner's outcome, followed by working samples of existing product controls.

- One continuous particle population changes into code, converging attempts, an open editorial, a revision loop and dialogue. Formations hold beside their explanation before moving to the next chapter. The remaining points keep the page-wide atmosphere.
- Fine-pointer movement repels nearby points; native buttons support click, touch and Enter to scatter and regroup them. Spring motion uses stiffness 100, damping 10 and a bounded timestep. Layout anchors are cached and refreshed on resize; there are no per-frame layout reads.
- Added a clearly labeled local revision-list sample using the real product terminology. It does not save account data or imply that a bookmark schedules a task. Existing diff, attempt and editable editorial samples remain intact.
- Removed the companion's perspective wrapper so the shared canvas and its dialogue formation stay aligned. Reduced motion draws static scroll-position compositions; pointer and pulse animation are disabled. Hidden-page work pauses.

Verification: TypeScript, focused ESLint and production build pass. Browser checks covered 1280px, 828px and 393px layouts, keyboard-triggered particle exploration and the sample revision checkbox. The mobile document had no horizontal overflow. The rebuilt main preview on port 5173 displays the editorial formation with no captured console warnings/errors. Screenshot: `work/particle-story/editorial.png`. Reduced-motion branches were reviewed in code, not emulated in this browser pass; Arc motion acceptance remains a user-device check. Skills folders were not modified. No backend, authentication, extension or learner-data changes.


## 23 October — composition, reading clearance and type hierarchy

Follow-up to the user's report that the feature sequence felt like plain stacked sections, the particles crossed content, and type looked pale. Applied the read-only animate, better-ui and STE skills. Purpose remains first-visit explanation; no product workflow or data changes.

- Composed each journal chapter as a narrative/artwork lane beside its real interactive product example, with aligned starts and consistent chapter spacing. On phones these become a clear reading sequence.
- Increased heading weight, body size and contrast. Used a restrained serif emphasis for the learner outcome, while keeping the existing interface typography for actual product controls.
- Cached protected text/control rectangles and erase all canvas output behind them, including glow and click ripples. Ambient points are dimmer. Resize observers cover editorial and accordion changes; font readiness refreshes measurements. No per-frame layout reads.
- Particle formation timing now follows chapter entry rather than waiting for the lower illustration to reach the viewport center. Reversible scroll interpolation eases between anchors. Product examples reveal through opacity only, so reading areas do not slide beneath the artwork.
- Reduced-motion alternatives and keyboard-accessible exploration remain. No skills files were changed.

Verification: TypeScript, focused lint and production build pass. Browser checked 1280px, 828px and 393px layouts, with no measured document overflow. Verified native Enter particle interaction, visible stable comparison formation, and editorial edit/preview controls on mobile. No browser console warnings/errors were captured. Screenshot: `work/particle-composition/insights.png`. Reduced-motion branches reviewed in source; this is not an Arc performance or all-device acceptance claim. Local preview servers were restored after finding both stopped.


## 23 October — persistent feature demonstration and visible motion

The user rejected the masked particles, bouncy movement, disconnected shape icons and remaining flat Orby drawings. This supersedes the previous composition checkpoint's mask approach.

- Replaced the stacked journal chapters with one persistent demonstration: captured attempts, their correction, an editable explanation, and a personal revision bookmark. Large desktop layouts advance the same workspace while scrolling; native step buttons provide direct control at every size. Smaller viewports and reduced-motion preferences use the direct controls without a long pinned sequence.
- Explanatory particles now render in a dedicated local canvas above the content. Removed reading-area erasure and the page-spanning shape travel. Targets approach through monotonic exponential interpolation, with no velocity or spring overshoot. Travelling light traces keep settled formations visibly active. Pointer interaction and click displacement remain bounded inside the illustration surface.
- Replaced the generic code/book icons with captured-code records, before/after comparison and explanation structures, paired with labels and the functioning example below. Revision completes the same four-step journey.
- Removed both flat Orby drawings: the SVG renderer fallback and the companion conversation mark. The actual Three.js hero remains; greeting is disabled until it renders successfully. No simulated flat character stands in for WebGL failure.
- Sample attempt selection, code comparison, editorial edits and revision bookmarking remain local; no learner data is transmitted. The skills folder remains untouched.

Verification: focused lint, TypeScript and production build passed. Initial desktop browser checks confirmed a pinned stage, scroll-driven chapter changes, direct step selection and visible formations. Final four-step mobile and production visual verification is recorded after completion below. Reduced-motion behavior is implemented and source-reviewed; no all-device smoothness claim is made.

Final handoff: the four-step source passes TypeScript, focused lint and production build; both local listeners were verified on ports 5173 and 5198. Browser security blocks the preview's existing data-URL connection-error page. A normal HTTP page was requested from the user; final four-step mobile visuals and a fresh screenshot remain pending. Do not describe this checkpoint as fully visually accepted.


## 23 October — expressive editorial landing direction

The user requested a different style with a large opening that establishes background, midground and foreground, followed by major product scenes and smaller typographic motion. Applied the read-only animate, better-ui and STE skills. This is a marketing/first-visit explanation and delight pass; it does not change learner workflows.

- Introduced a graphite, porcelain and warm amber direction with oversized uppercase Manrope headlines and strong type hierarchy. Replaced the serif outcome lines with the same bold grotesque family. Added a scoped expressive stylesheet so account forms retain their own layout.
- Opening layers establish an ambient light field and perspective floor, a depth disc and real Three.js character, then masked foreground titles and actions. CSS runs the predetermined entrance; the character's entrance still waits for its first successful render. There is no overlay or interaction lock.
- Removed the rejected particle canvases and their unused components/sampler. The four working product steps remain. Each step now has a typographic explanation based on the sample itself, including the actual ++write correction, a reversible progress meter, and a travelling light accent. Product-frame entry uses a scroll-triggered perspective/clip reveal. Reading and editing content does not drift with the pointer.
- Restyled the companion, FAQ, final CTA and interactive wordmark to match the stronger hierarchy. Removed the wordmark spring's bounce. Flat Orby fallback/conversation drawings remain absent.
- Reduced-motion paths suppress positional entrances, perspective floor and travelling accent; direct step controls remain available. Hover-only interactions remain pointer-gated. Skills files were not modified.

Verification: TypeScript, focused lint and production build pass. Checked desktop 1280px, tablet/default 828px, phone 393px and narrow 320px layouts; the measured 1280/393/320 documents have no horizontal overflow. The 3D renderer reaches ready state. Verified mobile step selection, editorial editor access and revision bookmark state. Rebuilt production preview on port 5173 has no captured console warnings/errors. Viewport overrides were reset. Proof: `work/landing-expressive/hero.png` and `work/landing-expressive/product.png`. This is a reviewable design direction, not a claim of user acceptance or measured smoothness on every device. Reduced-motion alternatives were source-reviewed rather than emulated.


## 23 October — the landing moment as an orbital sequence

Scope narrowed by the user to the opening. The rest of the landing page is held at the preceding checkpoint. Applied the read-only animate skill: rare/first-visit explanation and delight, a real Three.js camera path, no spring bounce.

- Replaced the three stacked commands with natural text: “Your work, in orbit.” The phrase wraps according to available space. Removed the wire discs, perspective-grid backdrop and separate CSS character entrance.
- The cinematic renderer now runs one arrival timeline after compilation: a volume of light gathers, Orby follows a curved path from depth, and the camera settles as the headline reaches full contrast. The character, field and camera are updated continuously, rather than swapped as slides. The field continues a slow orbital drift after settling.
- The timeline uses active elapsed time, while the shared character pose still receives bounded physics deltas. Visibility pauses the scene. The existing non-cinematic auth scene retains its prior behavior. No flat Orby fallback was added.
- Phone framing is selected by actual renderer width, with a separate final vertical position; tablets retain side-by-side framing. The greeting remains unavailable until a successful rendered frame. Failure restores readable headline contrast. Reduced motion starts with the settled composition and does not run a continuous arrival.
- Caught and fixed the initial copied-position-buffer bug and the tall-tablet camera breakpoint during browser review.

Verification: TypeScript, focused lint and production build pass. Browser observed preparing, gathering, approaching and settled states, with progress reaching 100. Tested phone 393px and desktop 1280px framing, plus the default 828px tablet composition. Phone measured no horizontal overflow. Saved successive observed frames under `work/orbital-arrival/sequence-*.png` with phase/progress in `sequence.json`. Phone proof: `work/orbital-arrival/phone.png`. Main preview is updated on port 5173. Reduced-motion alternatives are source-reviewed; no claim of all-device smoothness or user acceptance.
