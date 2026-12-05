# Landing entrance: scattered effort finds its orbit

Scope: the first viewport and its hand-off to the existing product demonstration. This is a storyboard and implementation contract, not approval of the later landing sections.

## The single shot

| Time / reference frame at 60 fps | Foreground | Midground | Background | Meaning |
| --- | --- | --- | --- | --- |
| 0–1 s / 0–60 | A few soft particles pass close to the lens. Navigation and signup remain available. | The actual Orby model is already rendered at a large scale, turned three-quarters toward us. | A broad, scattered volume of light fills the viewport; amber illumination is concentrated near Orby. | Your work has substance before it has structure. No empty loading screen. |
| 1–2.6 s / 60–156 | Nearby lights follow the same gathering motion, with perspective depth. | Orby turns to face the visitor. The camera continuously retreats; the character shifts toward its final composition. | The same points converge into a thick orbital cloud around Orby. No replacement objects or wire outlines. | Orbit brings scattered effort into a place you can return to. |
| 2–4 s / 120–240 | The headline lifts into full contrast as the composition makes room. | Orby continues the same turn and settles to the side on desktop, below the copy on phones. | The cloud contracts into the character's visual area. Light intensity follows the gathering, then eases. | “Your work, in orbit.” The words name the action we just saw. |
| 4–5.2 s / 240–312 | Description reaches full contrast; actions remain usable. | Camera decelerates without spring overshoot. Pointer attention becomes available. | The orbital cloud continues slowly, with no reset at the end of the entrance. | A scene becomes an interface. Scrolling continues normally into the real journal sample. |

These are overlapping intervals within one shot, not four slides or scene swaps. The same identities, camera, points and lighting persist throughout.

## Motion and composition contract

- One active-time clock drives camera, model, particles, lighting and paused native text animations. Phase labels are diagnostics only; they do not trigger transitions.
- Start only after the actual first frame is ready and the motion preference is known. Shader compilation must not consume the entrance timeline.
- Use the existing ease-out and ease-in-out curves. No spring/bounce, scroll lock, flash, mandatory wait, ribbon, wireframe shape, static logo card or flat Orby fallback.
- The headline wraps naturally. On desktop, the final orbital volume lives to the right of the text. On phones it stays below the controls throughout the shot, using the current camera distance to preserve its projected position. Projection derives from viewport proportions, not a fixed desktop crop.
- Pointer effects are modest and mouse-only. Touch has no fake hover. Reduced motion opens in the final composition and renders only on demand.
- When offscreen or hidden, suspend the clock and rendering. Context loss restores readable copy. No third-party requests or new model assets.

## Coverage and acceptance

- Record actual intermediate browser frames, not only a final screenshot.
- Check broad desktop, tall tablet, narrow phone: complete character silhouette, readable text, no horizontal overflow, reachable actions.
- Verify the startup motion preference never changes a completed pose back into an entrance.
- Typecheck, scoped lint, production build; check browser shader/runtime errors.
- Automated checks cannot certify subjective appeal or physical Arc frame pacing. Those remain explicit user review items.

## Implementation and verification record — 24 October 2026

Implemented in `ArrivalChoreography.ts`, isolated from the workspace renderer. The new GPU point shader keeps 2,400 point identities through the gathering; it no longer uploads every position from JavaScript on every frame. Camera distance, model turn, orbital gathering, light and text use the same active-time sequence. Reduced-motion initialization is resolved before mounting the scene, avoiding a final-pose-to-intro jump.

The first browser frame pass caught a tablet silhouette crop and text overlapping the large opening character. Projection-based character sizing corrected the crop; the headline/eyebrow now enter after the opening character move rather than appearing as dim overlapping text.

Observed at 828×1028 and 393×852: complete final character and legible settled text. The production sequence was then captured at 320×800 and 1440×900 at opening, gathering and settled stages. The phone sequence no longer crosses the signup button. The desktop opening capture exposed an upward offset that clipped the antenna; that offset was removed before the final inspection. No horizontal overflow was observed. These captures establish changing geometry and continuity of identities, not a frame-rate benchmark.

Scoped ESLint, TypeScript and the standalone production build passed. The production browser reported no shader/runtime warnings or errors. Reduced motion, graphics failure and offscreen suspension have been reviewed in source; reduced-motion device behavior and physical Arc frame pacing remain unverified. The production preview runs on port 5173. The skills folder was read only and is unchanged.
