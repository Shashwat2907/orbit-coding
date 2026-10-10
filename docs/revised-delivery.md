# Revised delivery contract — 9 October 2026

This revision responds to the user's rejection of the initial interface and its apparent manual-tracker workflow. The previous preview is an implementation scaffold, not an accepted design or verified release.

## Product priority

Automatic activity capture is the normal path after secure connection setup. LeetCode and Codeforces activity must create attempts and code snapshots without retyping records. Selected GitHub repositories must produce a development activity feed, changed-file evidence, task suggestions and a review against completion criteria. The website proposes outcome links; the owner confirms learning understanding. Manual input is limited to unavailable evidence, assistance/understanding reflection, corrections, and calendar or availability changes.

Show source coverage, freshness, queued work and account setup directly beside observed activity. A refresh button is a recovery control, not the principal synchronization mechanism. Scheduling and reminders must run when the website is closed. A saved schedule alone is not verification.

## Revised visual direction

Use UI UX Pro Max guidance and Anthropic Frontend Design as design inputs, then review against the user's actual Arc, Dia, Apple, Clicky, Cluely and Notion references. Warm mineral surfaces, near-neutral ink, muted fig and sage accents, soft material grain, a restrained rounded type system and an agenda-first composition replace the initial blue card dashboard. This is a daily work tool, not a marketing-page layout.

One memorable abstract companion is the expressive center. It responds to attention, listening, thinking, helping and celebration. It appears beside current work, with contextual actions and preserved screen access. A robot illustration and static chatbot launcher do not meet this revision. Pointer, touch, keyboard and reduced-motion behavior must all be designed.

Motion conveys relationship: navigation maintains spatial continuity, day selection moves the active marker, opening a task preserves its origin, and saving shows a settled state. Decorative perpetual motion remains confined to the companion and stops when hidden, offscreen or reduced-motion is requested.

## Storage revision

The original single JSON workspace aggregate is not suitable for three years of accumulating attempts, messages, sync jobs and reviews. Replace it with indexed, owned records and independent code/object storage. Keep repository boundaries explicit so Postgres can be used through an HTTP-capable adapter or a separate service when provisioned. Do not claim a Postgres deployment without an actual database. D1 remains the currently available provisioned storage and can store normalized records; code snapshots remain in R2.

## Release gates

1. Commit the current functional scaffold and validation results.
2. Rebuild and review the visual system and companion at phone, tablet and desktop widths.
3. Replace the aggregate storage, implement automatic sync orchestration, and expose useful development evidence.
4. Verify real source coverage and private background invocation independently.
5. Publish a private build with limitations stated; account and device checks requiring credentials remain explicit and incomplete until performed.

Sol handles ordinary UI and motion iteration. Request Astra for a specific complex 3D/shader scene, difficult cross-system architecture review or unusually difficult defect if needed; do not imply changing model automatically guarantees design quality.

## Multi-user learning journal revision — 9 October, evening

User decisions: create a new Supabase project in the Shashwat organization, Mumbai region; retain detailed editor replay for 90 days. Submitted code, attempts, notes and findings remain durable separately. Deployment is later; this revision remains local until reviewed.

The problem record is now a journal rather than a completion form: a prominent source link, submission timeline, previous-source comparison, evidence categories, notes and an explicit replay coverage state. Counts are observed counts, not invented lifetime statistics. Known session/task links define work periods; a six-hour gap is only an inferred grouping, never proof of revision intent. A pivot requires semantic evidence and correction support; line counts do not establish it.

The profile now has a combined/platform-filtered heatmap and recent activity. A public accepted-only feed cannot support a platform-wide acceptance or accuracy rate. Contest histories, full historical ingestion, proficiency claims and topic strengths still require additional real evidence and UI.

The Supabase connection is available and the user selected the organization/region. Provisioning is blocked because its required `get_cost` operation reports UNAVAILABLE. No project was created and no cost was guessed. Current application persistence remains D1/R2. The migration under `supabase/migrations` is a tested phase-1 learning-evidence schema, not a completed backend cutover. It has typed owned records, cross-owner foreign-key constraints, RLS, indexed histories, replay expiry metadata, optimistic note writes and transactionally queued submission analysis. A local PostgreSQL engine test verifies these properties. Production Auth, identity mapping, ingestion worker, replay/object cleanup jobs, migration of planner/coaching/integrations and a rollback rehearsal remain required.

### Automatic evidence pipeline still to build

Extension captures only the coding editor after explicit setup: stable device/event IDs, monotonic sequences, periodic full checkpoints plus bounded edits, focus/idle intervals, and submission markers. Store a durable local queue and reconcile acknowledged IDs. Record platform submission IDs and endpoint verdicts; never infer the verdict by scanning the first status elsewhere on the page. No platform cookies are transmitted. Unsupported editors report a capture gap.

Automatic focus time is foreground editor activity with an idle timeout. It is not wall-clock time between submissions and is separate from a user-started focus timer. Only current-episode submissions can satisfy its solve evidence; independent recall still requires a learning check. Resubmission after acceptance does not automatically imply revision. Planned revision gives explicit intent; otherwise Orby asks one contextual question and retains unknown if unanswered.

Replay uses timestamped editor events, not screen video. Expired replay objects must be deleted through an outbox job, then expired event rows removed; setting an expiry column alone does not enforce retention. This cleanup is not yet running. Old code snapshots support comparisons but cannot reconstruct old editing history.

### Inference and Orby

Use deterministic calculations for counts, dates, verdict sequences, diffs, capture gaps and scheduling. They work without an AI quota. Semantic interpretation (bug fix, changed invariant, alternative algorithm, complexity, assistance-to-recall progress) needs structured model output with evidence IDs, uncertainty and a next action, validated against C++ cases. Cross-problem findings need repeated evidence and must respect user corrections.

For personal free inference, evaluate an Ollama worker on the user's Mac. Structured JSON output is supported by the official API: https://docs.ollama.com/capabilities/structured-outputs . A private outbound job worker avoids exposing a local inference port; the Mac must be awake. Hardware fit, model quality and latency are unverified, so no model or unlimited free hosted service is promised. Gemini remains an optional bounded adapter; check current quotas and data policy at https://ai.google.dev/gemini-api/docs/pricing . Tracking remains available when inference is queued.

Orby's redesign remains outstanding: one shared contextual character, consistent identity across website/extension, intent-based listening/thinking/uncertain/relaxed/celebration states, speech transcription and evidence-aware conversations. Do not describe the existing pearl SVG and chat panel as the finished companion.

Company-tag candidates: liquidslr/leetcode-company-wise-problems and snehasishroy/leetcode-companywise-interview-questions. Their conventional LICENSE endpoints returned 404 during inspection; redistribution terms and data provenance have not been established. No data imported. An eventual association includes source URL, source date, confidence and attribution; community tags are not verified hiring frequency. Do not copy premium statement/solution content.


### Provisioning update — 10 October 2026

The user supplied the newly created Orbit project URL. Verified project `gcduukmpipmgmzfbthfr`, Shashwat organization, Mumbai, healthy. The phase-1 schema and advisor fixes are now deployed and checked on real Postgres. This supersedes the provisioning blocker above. The application has not switched databases or identities. The automatic evidence pipeline described above is now implemented locally, including durable editing totals and replay controls, but real signed-in platform coverage and unattended retention still require verification. See `supabase-cutover.md`.
