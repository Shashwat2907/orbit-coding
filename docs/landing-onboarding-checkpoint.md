# Landing page and self-service onboarding — 20 October 2026

The latest public presentation supersedes the visual design below. See
[public motion and account-entry reconstruction](public-motion-checkpoint.md).
The account/admission and onboarding behavior described here is retained.

## User direction and scope

The user brought the landing page and public onboarding ahead of deployment, then
chose open self-service signup. They have no domain or email sender and asked for
an efficient free approach. This supersedes the earlier decision to defer the
landing. Interviewer mode and the rest of the feature backlog remain later.
Hosting preparation now recommends Vercel Hobby for the personal non-commercial
beta, the existing Supabase Free project, and GitHub signup. See
[the comparison and configuration steps](free-launch-choice.md).

## Working product journey

- `/welcome` is the public landing even for an already-signed-in owner. Anonymous
  `/` shows it too; authenticated `/` retains the workspace. Unauthenticated
  workspace query links still go through sign-in with the destination preserved.
- The landing uses the existing locally bundled Three.js character, a new
  full-width orbital hero and scroll-driven Capture → Understand → Remember story.
  All example code and recall text are illustrative, not copied from a learner.
  Pointer depth stays within the decorative 3D composition. Scroll progress tilts
  a sticky journal and selects its matching chapter; keyboard-accessible chapter
  links remain available. On phones, all three examples become a vertical story.
  No AI calls are made by the landing page.
- The character is mounted only near the viewport; its existing WebGL failure
  fallback, hidden-document pause, pixel-ratio cap and reduced-motion behavior
  are reused. The core copy, links and first example are server-rendered.
- `/signup` and `/signin` support GitHub login when configured. The request is
  same-origin POST, the SDK sets PKCE cookies, redirects are restricted to the
  configured Supabase authorize endpoint, and the callback verifies the session.
  Only profile/email scopes are requested. Repository synchronization remains a
  separate connection. Existing password accounts retain sign-in.
- Email signup, confirmation, recovery and authenticated password replacement
  are implemented behind a separate email-delivery flag. Passwords are not logged
  or retained by Orbit. Email confirmation is not disabled to bypass SMTP limits.
  The launch path uses GitHub and does not require buying a domain/email service.
- Public admission is opt-in and accepts verified, non-anonymous Auth users.
  Private-pilot mode keeps its existing allowlist. Device grants remain signed,
  audience-scoped and checked against the owner's saved active pairings. No RLS,
  database grant or storage access policy was broadened.
- New users get the existing native empty-workspace initializer, not the old
  personal seed. They enter `/start`: display name/handles/available minutes →
  installation/pairing guidance and actual pairing status → optional sealed
  Gemini key/explicit AI consent → readiness and links into Tracker/Dashboard.
  Saves use owned storage and revision checks. Failed/conflicting saves retain
  local values; refresh does not replace the form. Status polling is serialized,
  abortable and skipped while hidden. No saved key/token value is returned.
- Finishing setup stores versioned metadata, not task completion or an accepted
  study schedule. Repeating Finish is idempotent. Optional pairing/AI can be done
  later. Setup can be reopened from the sidebar. Existing work is preserved;
  fixed personal semester copy/fallback identity is removed from new-user paths.
- The server-only public worker admission path reads verified Auth IDs, excludes
  anonymous/banned accounts, rediscovers accounts on later passes and processes
  only already-created workspaces through existing owner-scoped storage. Private
  mode remains explicit. No manual environment edit is needed for each new user.
  Discovery has a documented bounded-beta cap and is not a scalability guarantee.
- `/privacy` explains capture, approximate timing, AI context, voice, exports and
  current beta limitations. It explicitly does not claim self-service deletion
  already exists. Device revocation remains available in the workspace.

## Skills and concrete design decisions

Read the attached read-only STE, better-ui and animate skills, plus the applicable
surface, enter/exit and stagger recipes. Their optional layout/type/color/a11y
companion skills are not installed; none were invented or modified.

Frequency gate: first-visit marketing. Purpose: explanation, spatial consistency
and delight. The user rejected the first brochure-like landing and explicitly
requested a stronger 3D/motion treatment. This supersedes its earlier visual design.

- Dark graphite, warm porcelain, copper attention accents and a restrained lilac
  character scene. A large editorial headline leads into a contrasting light
  manifesto, sticky product demonstration, contextual conversation and final CTA.
- The articulated Three.js Orby is the hero, with perspective orbital planes and
  layered satellite surfaces. Mouse-only tilt uses Motion springs with duration
  .5 and bounce .2. Orby/plane scroll values use full transform strings; chapter
  React state updates occur only when crossing a chapter boundary.
- Marketing entrance uses the existing ease-out token, 600ms duration and 100ms
  semantic stagger, with opacity, 12px travel and 4px blur. This longer duration is
  reserved for the rare marketing entrance. One-time section reveals use opacity
  and transform over 600ms. They stay visible without JavaScript. An initial
  clip-path/observer interaction that kept sections hidden was found and removed.
- Routine chapter changes use a 150ms opacity transition and static current-step
  labels. The sticky journal tracks the chapter list, not the heading above it;
  an initially early chapter transition was corrected during browser inspection.
- Reduced motion removes parallax, pointer tilt and travelling section reveals;
  the existing character renderer settles its pose. Hover is fine-pointer gated.
  Touch has no pointer tracking. Press feedback remains .96 over 150ms. Native
  scrolling, links and FAQ disclosures retain their semantics. No wheel hijacking,
  fake activity, external images, new dependencies or model calls were introduced.
- Shared public styles remain for authentication/onboarding. Only the cinematic
  shell variant gets the new visual language. Removed obsolete landing selectors
  rather than retaining two competing designs. No skills were modified.

## Verification and limits

Production web/type and worker builds pass. Domain/owned-Postgres tests cover
empty initialization, admission, account separation, stale writes, preserved
learning records, consent/key status, completion metadata and idempotence.
Synthetic production Auth checks cover existing private mode, public signup,
one-use PKCE confirmation, missing verifier, safe redirects, GitHub profile/email
scopes, password recovery and authenticated replacement. Worker process restart,
deadline, duplicate-idle and shutdown checks pass with isolated transports.
All **506 automated tests pass**, along with focused lint. No real account,
email, OAuth app or sample learning records were created for those tests.

The revised landing has been inspected in the local browser at 1440×960,
820×1180, 393×852, 320×780 and 1280×650. No horizontal document overflow was found.
The 3D renderer reached `ready`; it unmounts outside the viewport. All three chapter
links match their journal states, including keyboard Enter. FAQ open state works.
The compact journal was checked for internal clipping: all three panels have
scrollHeight equal to clientHeight after correcting their short-window height.
The earlier setup checks remain historical and were not repeated or saved during
this landing-only redesign. New screenshots are in `work/landing-cinematic/`.

The redesigned source passes the production build, TypeScript and focused lint.
Existing private/public production Auth fixture checks pass again. The 506-test
baseline above belongs to the initial onboarding delivery; the complete test suite
was not rerun for this presentation-only change.

No actionable UI-polish findings remain on the inspected states: **Approve those
states only.** Physical touch, no-WebGL device behavior, reduced-motion preference
emulation and slow DevTools animation replay/frame pacing were not verified in
this browser. Existing fallback/reduced-motion code is retained; this is not a
universal smoothness claim.

Actual GitHub OAuth registration/provider configuration, stable hosted URL and
real new-user signup/pairing/capture are pending external setup. The feature flags
stay off in the real local environment until that setup is ready. Email signup
stays off without a sender. Vercel configuration is prepared, not deployed or
adapter-verified. No account plan, schedule, provider permission or secret upload
was changed. Public lifecycle/deletion and wider product backlog are not claimed
finished by this checkpoint.
