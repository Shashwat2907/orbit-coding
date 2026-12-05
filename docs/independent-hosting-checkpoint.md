# Independent hosting — verified 15 October 2026

**16 October follow-up:** real sign-in, restricted verified-TLS Postgres access,
private runtime tables and a private bucket now pass live checks. Learning data
is still on D1/R2. See [live Supabase setup](live-supabase-checkpoint.md); statements
below about unapplied cloud schema describe the earlier checkpoint.

## Decision

The user explicitly rejected ChatGPT Sites as Orbit's future host. Target an
ordinary **Node.js / Next.js service on Render**, **Supabase Auth / Postgres /
Storage**, and a separate **backend worker**. Neither login nor background jobs
may require a ChatGPT subscription, an open Codex session, or a Sites connector.
Equivalent Node/container hosts remain possible; avoid Render-specific domain code.

This supersedes Sites deployment recommendations in older notes. Do not publish
another Sites version as the intended release. Existing preview/data stay available
until a verified migration; do not delete the old Site, schedules or archive here.

## Implemented in this checkpoint

- Native Next production build/start commands, separate from the working legacy
  preview. `build:standalone` uses ordinary Next/Webpack and `.next-standalone`.
  `dev:standalone` uses port 5174; the existing preview stays on 5173.
- Build-selected runtime and identity adapters. Native builds do not import the
  Cloudflare Workers environment or use Sites identity headers.
- Supabase cookie authentication: server-verified user, session refresh before
  rendering, propagated refresh cookies and private/no-store responses.
- `/signin` accepts existing password accounts only. Sign-out is POST-only.
  Missing/foreign origins are rejected; redirects use configured `ORBIT_APP_ORIGIN`.
  No account creation, invitation, email, password change or live sign-in performed.
- Private-pilot access requires exact UUIDs in server-only `ORBIT_ALLOWED_USER_IDS`.
  Empty configuration denies access. Editable profile metadata never grants access.
- Native jobs route rejects the old Sites service-header shortcut. The future
  worker must call domain services under a server credential, not fake a browser.
- Native new-workspace factory is empty: no imported personal roadmap/history,
  platform handles, saved credentials, device grants, AI consent or reminders.
  The initial-workspace factory and Sheets adapter exclude the legacy seed. A
  source-copy build without private seed/local secrets passed with reused installed
  dependencies. Existing workspace records are unaffected. Native Sheets requires
  an explicit per-owner mapping; no personal spreadsheet fallback is available.

**This is an independent runtime under construction, not the migrated application.**
The shared workspace/code/history/backup paths now select native Postgres services;
learning, editor/replay, leases, job status and speech cache ports are also connected. See [native storage integration](native-storage-integration.md).
Missing configuration fails explicitly; signing in must not silently route writes
back to D1 or create an ephemeral SQLite database. Do not deploy it for daily use yet.
Provider handles and credentials are scoped per account in native builds. Academic
defaults, Sheets mapping migration, real database/object acceptance,
deployed device transport and independent job execution remain release work.

## Configuration (runtime secrets, not chat or Git)

- `ORBIT_APP_ORIGIN`: exact HTTPS application origin; localhost HTTP for development.
- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: public client
  configuration. Never put the Supabase secret/service-role key in these fields.
- `ORBIT_ALLOWED_USER_IDS`: comma-separated verified Supabase account UUIDs for the
  private pilot. Do not infer owner mapping from email/name or a request header.
- Credential encryption and later worker/database secrets are separate server-only
  settings. Preserve the old encryption key during migration or explicitly reseal
  credentials; never silently replace it.

`npm run build:standalone` / `npm run start:standalone` are the native commands.
A build is not a deployment gate: the database migration is still required.
No Render project, paid plan, public registration or cloud resource was created.

## Next checkpoint: safe data migration

Progress on 15 October: the prepared Postgres repository, local database tests and
read-only source inventory are recorded in [the storage checkpoint](postgres-storage-checkpoint.md).
The user's completion-first priorities and deferred interviewer mode are in
[the completion backlog](completion-backlog.md).

1. Inventory every D1 collection and R2 object type, including credentials, grants,
   chat titles, replay events/activity summaries, jobs, source hashes and user edits.
2. Define explicit old-owner → verified Supabase-user mapping. No email-only match.
3. Implement owned Postgres records and private Storage access, transactional
   optimistic commits and atomic outbox updates. Preserve IDs/provenance and
   user-edited editorials. Replace direct SQLite queries and hardcoded accounts.
4. Dry-run the migration; compare counts/hashes and representative full journeys.
   Test two identities, denied cross-user reads/writes and concurrent commits.
5. Switch exactly one write authority. Retain a read-only export and a rollback
   procedure that includes writes made after the switch, not just the initial dump.
6. Verify the user's own account, sign-out, expiry/refresh and current learning data
   on the standalone app before replacing their everyday preview.

## Autonomous sync and editorials — implemented locally

The separate Node worker now consumes durable Postgres jobs with renewal, fenced
writes, saved reservations and bounded retries; see [worker checkpoint](background-worker-checkpoint.md).
Keep existing quota guards and user edits. Provider polling, code analysis,
editorial repair, retention and reconciliation must continue after browser/Codex
closure. Isolated C++ validation is separate from the web/worker process; compilation
and sample tests qualify drafts but do not establish hidden-test correctness.

The release test is a real acknowledged submission, then all app/coding tabs and
Codex closed: the backend completes or reports a precise pending/failure state,
and another device sees the result. No heartbeat automation or agent-written
per-problem repair is accepted as the product scheduler.

## Hosting and costs

Render supports full Next.js as a Node web service and separate background workers.
Its free web services sleep after 15 idle minutes; background workers do not have a
free instance tier. Therefore dependable unattended work needs an appropriately
funded always-on worker or a deliberately chosen scheduled execution alternative.
The app's logic, durable queue and storage should not depend on the host brand.
No budget or paid-plan change has been made. API inference quotas remain separate
from hosting cost and from ChatGPT subscriptions.

## Validation and limits

- Native Next production build and existing Vinext build passed independently.
- Latest checkpoint: all 300 tests passed; focused lint, TypeScript and diff
  whitespace checks passed. See the native storage checkpoint for exact scope.
- Local native HTTP checks: forged Sites identity/service headers yield 401;
  protected root redirects to `/signin`; missing/foreign/cross-site form origins
  yield 403; oversized form yields 413; sign-in is private/no-store.
- Unit coverage: exact private allowlist, redirect/origin attacks, fresh workspace
  isolation and absence of private seed/consent/grants.
- `node scripts/verify-independent-auth.mjs` passed the full HTTP flow against an
  isolated, explicitly loaded fake provider: sign-in, account rendering, expired
  session refresh/cookie propagation, sign-out and denial of a second account
  attempting to claim the allowed identity through profile metadata. The fixture
  blocks external fetches and does not import into application code.
- Real Supabase account sign-in/refresh/sign-out and two-user data isolation are
  **not yet verified**. Layout checks used a noncredential placeholder key with no
  session. No learning data or credentials were sent to a new service.
- Sign-in checked at 1440×900, 768×1024 and 390×844: no horizontal overflow;
  visible form controls are 48px tall. Screenshots are in
  `outputs/independent-auth/signin-{1440,768,390}.png`. These checks concern only
  the new sign-in surface, not installed-device capture or the whole product.
- Seed-free source-copy build passed after isolating legacy imports. Dependencies
  were reused, so fresh installation and actual deployment remain separate gates.
- STE: explain current and target behavior separately. Better UI: retain the
  neutral/amber palette, explicit input edges and focus, 48px controls, bounded
  width, reduced-motion guarded press feedback. Skills were read without edits.

Sources: [Render Next.js](https://render.com/docs/deploy-nextjs-app),
[background workers](https://render.com/docs/background-workers),
[free instance limits](https://render.com/docs/free),
[Supabase server-side authentication](https://supabase.com/docs/guides/auth/server-side/creating-a-client).
Supabase changelog markdown fetch was unavailable; current official topic docs and
installed pinned SSR types were inspected. No remote schema was changed.

The worker implementation is verified with synthetic process restarts and local
transports; actual deployed closed-tabs acceptance remains pending. No hosting
resources or paid plan were created.
