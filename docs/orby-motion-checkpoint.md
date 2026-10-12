# Orby rendering checkpoint — 12 October 2026

The user clarified that the remaining Arc stutter is most noticeable when Orby
appears or moves. This checkpoint changes the character's rendering lifecycle,
not the restored design, tracking, coaching API, schedule or stored progress.

## Confirmed source issues and repair

- The website replaced its SVG fallback as soon as React's separate 3D scene
  mounted, before the first rendered character was ready. It now keeps the
  fallback in place and cross-fades to the rendered model over 180 ms.
- First render previously compiled shaders as part of drawing. The shared
  renderer now precompiles with its final lights before animation begins.
  [Three.js recommends compileAsync](https://threejs.org/docs/pages/WebGLRenderer.html)
  to reduce shader-compilation stalls where parallel compilation is supported.
- Hiding the page unmounted the website scene; returning allocated another
  renderer and restarted its clock. The scene now stays mounted with drawing
  paused. Returning continues the same clock without including hidden time.
- The extension's refresh path canceled its pending frame and reset timing on
  state changes. One shared scheduler now keeps a pending frame intact during
  state/level updates. Both surfaces reuse the same renderer and original rig.
- The website's separate React Three Fiber rendering layer and unused dependency
  have been removed. Three.js, the original geometry, materials, lights, website
  tone mapping, camera, DPR ceiling, articulated expressions, pointer gaze,
  greeting, celebration and reduced-motion behavior remain.
- Renderer resize work runs only when its dimensions change. Disposal stops
  frames/listeners and releases geometry, materials and the graphics context
  after pending shader preparation finishes. Rendering failure preserves the
  fallback instead of leaving an empty character surface.
- The rest timer no longer causes an immediate extra render on every state
  change. Rest is tied to the current activity period; a previous rest state
  cannot leak into a later period with the same state name.

These are source-level causes addressed, not a measured GPU attribution for the
user's Arc installation. The old first-300-ms dialog sample missed this journey.
Expanded loopback-only diagnostics include closing and later resizing, bounded
frame gaps and event timings. Orby reports actual callback cadence in a bounded
120-frame window. Neither diagnostic sends telemetry or stores learning records.

## Skills and motion choices

Read the trusted `better-ui`, `animate` and `ste` skills without changing their
folder. The purpose is preventing a jarring fallback/character swap and keeping
continuous character movement. Retained the current 260 ms entrance; added a
180 ms opacity transition using the existing ease-out token. Reduced-motion
preferences still remove movement. No rejected presentation pass was reapplied.

## Verification and remaining limits

- 186 tests pass, including frame coalescing under 200 updates, hidden-clock
  continuity, reduced-motion invalidation, failed-render cancellation and all
  existing expression contracts. TypeScript, production build, focused lint and
  unused-source audit pass. The remaining react-dom audit candidate is required
  by the framework, not an unused dependency.
- Desktop 1440×1000, tablet 1024×900 and phone 390×844 checked with real loaded
  records. Orby reaches renderer-ready state at each size. Greeting and resting
  were visibly verified; the phone character remains within its surface.
- Recent local moving-character samples have median cadence about 8.3 ms and
  95th-percentile cadence about 8.5–9.1 ms. One greeting window includes a gap
  above 33 ms; later tablet/phone windows include none. Cold transition samples
  still show occasional un-attributed gaps. This is not proof of zero stutter.
- The shared extension package is rebuilt and validated for UTF-8 and JavaScript
  syntax. Its installed Arc copy and a physical iPhone/iPad are not verified.
- Voice, thinking during a real provider response, live GPU frame presentation
  in Arc and a full hosted release timing trace are not established by these
  checks. No coaching request was sent or free-provider budget spent during QA.
- Existing unsent-draft protection remains. QA opened read-only records, typed
  an unsent test question and exercised greeting. No owner progress, sheets,
  authentication, deployment or database changes were made.
- The mobile closing guard retained the test draft. Build/dependency refreshes
  reset only that unsent QA text; no conversation was created. The temporary
  viewport override was reset before handoff.

Reviewable proof: ignored `outputs/orby-performance/{desktop,tablet,phone}.png`.
Do not move to another feature until the user reviews this character checkpoint.
