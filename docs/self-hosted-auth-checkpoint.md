# Self-hosted authentication checkpoint — 28 October 2026

Oracle setup is deferred at the owner's request because card verification is not
available. This checkpoint runs locally. It does not deploy Orbit, provision a
service, enable billing, replace the existing login or migrate learning records.

## Implemented

- `ORBIT_AUTH_PROVIDER` explicitly selects `supabase` (the existing default) or
  `self-hosted`. Invalid values fail; provider outages never switch identity.
- Better Auth 1.7.12 runs inside our Node application. Users, credential hashes,
  sessions and rate-limit counters use a private `orbit_auth` PostgreSQL schema.
  This stable version meets the workspace's dependency release-age policy;
  review the then-current security patches before production deployment.
- The existing email/password form, completion redirect, account-verification
  page, protected page/API identity and sign-out support the new provider.
  Requests cannot authenticate through caller-supplied identity/owner headers.
- Stored email verification and the private UUID allowlist are checked before
  issuing a session. Public-mode membership also requires verified email. No
  account linking or reassignment of learning records by email is enabled.
- Session cookies are HttpOnly, SameSite=Lax, and Secure on HTTPS. Server-side
  session reads verify SQL state; cookie caching is disabled. Sessions expire
  after seven days without rolling refresh. Sign-out deletes the SQL session;
  reusing the old browser cookie fails immediately, including in another auth
  instance. A different signing secret cannot authenticate an old cookie.
- Sign-in uses Better Auth's HTTP handler, including its database-backed limit
  of ten attempts per minute. The form boundary discards client IP forwarding
  headers. Until a trusted proxy is configured, this is one conservative shared
  login bucket per installation; public/multi-user scaling needs a separately
  tested trusted-proxy/account-abuse policy. No Redis service is introduced.
- `orbit_auth_app` has private-schema CRUD access without schema creation or
  elevated/inherited database roles. Its verified-TLS connection and signing
  secret are separate from the learning-record role and encryption key. The
  server rejects elevated credentials and reuse of the workspace encryption key.
- Bounded background account discovery can read verified users from our own SQL
  directory. It does not require Supabase's Auth admin endpoint in this mode.
- Existing Supabase login, signup, confirmation, GitHub and recovery remain the
  default. The new provider's public signup/OAuth/recovery endpoints stay closed
  even if the older provider's public flags are set. The current UI hides those
  unimplemented options instead of allowing calls to the old provider by mistake.

## Verification

The complete automated suite passes **519 tests**. Six new tests execute real
Better Auth hashing and the actual Drizzle adapter against disposable PGlite SQL
under a restricted role. They cover sign-in/session persistence, revocation,
expiry, verification/allowlist rejection, forged credentials/origins, body limits,
closed signup, durable throttling, private-table grants and HTTPS cookie flags.

`scripts/verify-self-hosted-auth.mjs` starts the built Next app on localhost:5197.
It checks the actual form → authentication → SQL session → account-verified page
journey, protected API denial, completion redirects, closed public flows and
revocation. A separate process checks verified-user discovery for the worker.
Only pg's network transport is replaced with disposable PGlite; Better Auth and
the SQL queries execute. External fetches are blocked in the fixture.

Existing production-process Supabase authentication/public-onboarding fixtures,
worker interruption/restart/cleanup checks, application and worker builds,
TypeScript and focused lint also pass. Logs are in `work/self-hosted-auth/`.

These checks do **not** verify an installed PostgreSQL server/TLS certificate,
real mail delivery, an actual migrated account, hosted infrastructure, Arc
pairing after cutover or full end-to-end migrated learning records. No changes
were made to `.env.local`, the attached skills, current credentials, data or
installed browser extensions.

## Remaining before activating the provider

1. Finish standalone schema/bootstrap and a reviewed, reversible owner-preserving
   migration. `orbit_runtime.workspaces` still references Supabase `auth.users`.
   Preserve the original account UUID and encryption key; do not infer ownership
   from matching email strings. Provision the replacement credential privately,
   without passwords in chat/logs or exposing a public account-provision endpoint.
2. Recover actual private object bytes, reconcile counts/hashes and newer writes,
   and restore the full database/files bundle in a disposable target. Storage's
   earlier HTTP 402 remains an unresolved recovery dependency.
3. Implement and test self-hosted signup/email verification/password recovery and
   optional GitHub OAuth. This is necessary before the requested public launch;
   closing those new-mode endpoints is a checkpoint boundary, not completion.
4. Configure actual PostgreSQL TLS, runtime roles, session cleanup/retention and
   trusted reverse-proxy handling. Run real cross-account and device acceptance.
5. Resolve release dependency advisories. The saved `npm audit --omit=dev` report
   lists nine dependency entries: one critical, three high and five moderate.
   This includes existing Next.js, sharp, source-map-js, Zod 3 and build-tool
   dependencies; audit membership alone does not establish exploitability of an
   Orbit route. Better Auth and its Zod 4.6.7 dependency have no advisory entries
   in this report. Do not run a forced major-version autofix or call the release
   security-clean. Recheck affected versions/routes and apply tested updates.
6. Enable the new provider only after migration/recovery acceptance. Keep the
   existing provider and archives intact for rollback. Hosting remains deferred.

Follow-up on 28 October: the [standalone recovery checkpoint](self-hosted-recovery-checkpoint.md)
now supplies the fresh-target schema and proves same-UUID restoration of a real
older archive. Current metadata was exported privately, but newer file recovery
still encounters HTTP 402. The live owner migration and public-auth flows above
remain incomplete.

Further follow-up on 28 October: [public email authentication](self-hosted-public-auth-checkpoint.md)
is now implemented and verified locally with a durable SMTP queue/worker. Actual
sender delivery and activation are still pending; self-hosted GitHub OAuth remains
separate. Current account/data settings have not been switched.

References used: [Better Auth database](https://better-auth.com/docs/concepts/database),
[email/password](https://better-auth.com/docs/authentication/email-password),
[Next integration](https://better-auth.com/docs/integrations/next), and the pinned
package's installed types/source. Relevant local Next 16.3.4 route/cookie guides
and the read-only STE/authentication/React review skills were applied. No visual
redesign or paid service was introduced.
