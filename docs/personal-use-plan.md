# Personal Orbit — 29 October 2026

**31 October update:** use [Orbit-owned authentication](owned-auth-checkpoint-2026-10-31.md).
All BaaS plans and the proposed Supabase-hosted login migration were declined.
Own login and private recovery are implemented; the remaining cutover requires
an owned database, verified data recovery and hosted multi-device acceptance.

**Clarification later on 29 October:** the owner requires online syncing across
devices without keeping their computer on. The authoritative target and decision
are now [the personal online architecture](personal-online-architecture.md).
“Same machine” below means backend/database/files together on a hosted server;
local-only operation is a rehearsal, not the intended release. No database switch
or deployment is authorized by this planning checkpoint.

The owner changed the target to reliable use by one person with a lightweight
stack. This supersedes public-launch and scale preparation as the critical path.
Keep existing features and public-auth code, but do not provision public services
or require signup email, marketing polish or multi-user operation to finish the
personal version. Oracle remains deferred. No paid service is authorized.

## Target stack

| Part | Personal target |
| --- | --- |
| Website and backend | Existing Next.js/React app, one production Node web process |
| Records and password login | One PostgreSQL database, separate restricted learning/auth logins |
| Replay and source files | Existing private filesystem adapter on the same machine |
| Sync and generated editorials | One existing Node worker, restricted to the owner's UUID |
| Browser capture | Existing Orbit extension, same installation and queued captures |
| AI | Existing configured unpaid provider; visible quota/failure/retry state |
| Backups | Consistent records/files archive and a verified restore, including encryption key |

Keep PostgreSQL because records, ownership checks, transactions, durable job
claims and the new login already use tested PostgreSQL code. A SQLite rewrite
would add another migration and validation project. PGlite remains an isolated
test/recovery tool, not an unverified production replacement. No additional BaaS,
Redis, cloud bucket, email worker, distributed queue or replica is needed for this
personal configuration. No existing feature code is deleted.

The profile can run locally for rehearsal without a hosting account or card, but
that is not the owner's release requirement. The final server must be hosted so
capture delivery, automatic sync and AI jobs do not depend on their computer
remaining awake. The extension's retained queue is not proof that a stopped
server processed a submission. Host eligibility remains unresolved. This is an
architecture choice, not a measured memory/CPU guarantee; measure the built app
and worker on the eventual machine before choosing limits.

## Implemented opt-in startup

`personal.env.example` is a blank candidate profile. After reviewed migration,
copy it privately to `.env.personal.local` and populate the existing owner's UUID,
original encryption key, new independent auth secret, restricted database URLs
and private directory. Do not copy real secrets into this document or Git. Never
generate a replacement encryption key for the existing workspace.

- `npm run check:personal` checks configuration only; it makes no connections and
  does not create accounts, directories or records.
- `npm run build` and `npm run build:worker` prepare the existing application.
- `npm run start:personal` first runs the worker's existing real schema/role/disk
  preflight. It then starts the production web process on loopback port 5173 and
  one worker. It stops both if either exits; an unexpected exit returns failure.
  An operator can restart the pair without losing durable queue state. There is
  no new auto-restart loop that could hide repeated failures.
- Public signup, OAuth and email delivery must be off. There must be exactly one
  allowed UUID, identical to the worker UUID. The profile rejects conflicting
  settings rather than silently retargeting an account.
- Learning pools are at most two connections per process, default two. Auth pools
  already have a two-connection ceiling. The conservative combined ceiling is
  eight connections if both processes initialize both pools. The worker polls
  every 60 seconds by default, adjustable to 60–300 seconds. These limits bound
  concurrency; they do not guarantee a memory footprint or eliminate AI latency.
- Application binding stays on 127.0.0.1. Later HTTPS hosting needs an explicitly
  configured reverse proxy/origin; this command does not expose the machine.

Real startup still uses the existing provider's full checks for TLS, role grants,
forced ownership restrictions, schema and private disk permissions. Authentication
remains required even on one machine. Public signup is not an account provisioning
tool in this mode. Existing verified-owner login must be migrated/provisioned and
tested privately first; an offline password-recovery procedure is still needed
before treating the personal installation as recoverable without email.

## Finish in this order

1. **Preserve and recover current progress.** Keep the active source and all private
   archives. The saved inventory still has 1,783 referenced keys absent from the
   validated local archives, with direct source downloads blocked by HTTP 402.
   Do not cut over incomplete files or substitute invented snapshots. This
   blocker remains even with only one user.
2. **Patch release dependencies.** The saved audit includes a critical Next.js
   advisory. Apply compatible tested fixes; a personal login is not a reason to
   skip security. Avoid introducing unrelated frameworks or services.
3. **Finish the owner migration and local recovery procedure.** Preserve UUID and
   encryption key; privately provision the owner's credential, verify sign-in,
   key recovery/password reset, exact records/files and rollback. Then activate
   the personal profile explicitly, without altering current runtime implicitly.
4. **Verify the owner's actual daily journey.** Fresh LeetCode capture/acceptance,
   tracker topics/recent work, replay reconstruction, observed solve time,
   automatic editable C++ editorial, insights, revision lists/scheduling and
   roadmap completion. Check real installed behavior, not only fixture tests.
   Check voice/text separation, automatic turn end and spoken reply. Verify
   Codeforces separately when the owner resumes the deferred device test.
   Preserve existing development/resource workflows and test their saved state.
5. **Prove routine operation.** Restart web/worker, disconnect/reconnect the
   extension, handle provider quota/outage, retry jobs without duplicates, and
   restore an archive including a new real submission. Record any unsupported
   or still unverified workflow explicitly.
6. **Verify the required hosted, two-device journey.** Follow the online
   architecture's eligibility and persistence checks; local-only operation is
   insufficient. No deployment, purchase or Oracle signup now.

Deferred rather than removed: public account acceptance, actual signup sender,
self-hosted GitHub OAuth, first-sign-in walkthrough, landing redesign, interviewer
mode, scale/load testing and broad multi-user launch. Existing public code stays
available for a later decision. Resource/course imports and deeper development
features also remain backlog items, not hidden completion requirements.

## Checkpoint evidence

Five new tests cover profile rejection of multiple owners/public flags/weakened
settings, identity/key preservation, real child-process failure cleanup, requested
shutdown, missing executables and forced shutdown of an unresponsive peer. The
actual launcher also passes its no-connection check and refuses startup after a
failed storage preflight in a disposable process fixture.
Release packaging includes this plan and the blank example but excludes private
`.env.personal.local`. These are configuration/process checks, not live migration,
memory benchmarks or installed-device acceptance. Current `.env.local`, account,
data, browser extension and services remain unchanged.

Applied skills: the project's read-only STE skill for clear scope/limits, and
backend architecture guidance to reuse the existing request, job and persistence
components. Installed Next.js self-hosting documentation was read before adding
the launcher. No UI or skill-folder changes were made.
