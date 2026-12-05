# Self-hosted signup and recovery — 28 October 2026

The self-hosted provider now implements email signup, verification/resend and
password recovery through Orbit's existing forms. This is locally verified code;
the active account/provider and `.env.local` remain unchanged. No sender account,
hosted schema, Oracle resource, paid service or real email was created/sent.

## Working journey

1. Signup validates the form, privacy acknowledgement and exact request origin.
   Better Auth generates a new UUID and credential hash, and saves an unverified
   user plus a verification mail job in the same SQL transaction. A queue failure
   fails the request and rolls back signup. Duplicate signup returns a generic
   response and preserves the existing account/password.
2. A dedicated Node mail worker claims up to five jobs per pass, outside long SQL
   transactions. It sends a plain-text confirmation/reset link over verified TLS
   SMTP. No arbitrary recipients, bodies, callbacks or SMTP settings are accepted
   from an HTTP API. Settings belong to the private server environment.
3. Verification expires after 30 minutes. It confirms the email without issuing
   a sign-in session or switching an already signed-in account. The user signs
   in with their password afterwards. Confirmation links can reconfirm an already
   verified address within their lifetime; they do not grant a login. The sent
   state has an accessible **Resend confirmation** form.
4. Recovery returns the same generic response for an unknown email. A valid reset
   link expires after 15 minutes and hands its capability into an HttpOnly cookie,
   then redirects to a clean `/reset-password` URL. The token is absent from the
   reset form HTML and hidden fields. On HTTPS, the cookie is also Secure.
5. A successful password reset consumes its token and revokes all SQL sessions.
   Reusing the link/cookie fails; the old password and old session no longer work.
   The reset-cookie is cleared and the user signs in with the replacement password.

Account ownership is never inferred from an email match. Existing UUID allowlist
rules stay in private mode. Public mode admits only verified users. The raw Better
Auth signup/account-edit APIs remain closed; the checked Orbit form boundaries
handle these flows. Self-hosted GitHub OAuth is still a separate pending feature;
its flags cannot accidentally send users through the old Supabase provider.

## Durable delivery and privacy

- New private auth tables hold the mail outbox and UTC-day attempt budget. They
  belong to the restricted auth role; the learning-record role has no access.
- Jobs use atomic leases and bounded retries. A restarted worker can reclaim a
  crashed lease. A failed/uncertain SMTP attempt consumes allowance. Delivery is
  at least once: a lost acknowledgement can resend a link, while reset tokens
  remain single-use. Lease ownership guards completion writes.
- The default limit is **50 SMTP attempts per UTC day**, persisted in SQL and
  shared by concurrent workers. The configured range is 1–500. Exhausted allowance
  fails/redacts queued jobs rather than bypassing the cap. Operators must still
  use a sender with an authorized free allowance; this cap does not determine a
  separately configured provider's billing or guarantee email deliverability.
- Recipient/link payloads are removed after success, expiry or final failure.
  Redacted delivery records and budget rows are retained for at most seven days.
  Worker logs contain counts, not addresses, proof tokens, passwords or SMTP errors.
- Better Auth's default background-error swallowing is overridden for durable
  queue callbacks, so queuing cannot silently fail. Actual SMTP delivery is always
  separate. Unexpected Auth handler errors are caught at our HTTP boundaries;
  queue errors are sanitized before they reach the library error handler.
- SMTP requires either direct TLS or mandatory STARTTLS, with certificate checks
  enabled. File/URL loading, SMTP debug logging and plaintext fallback are disabled.
  Incoming email proof URLs still contain tokens, so future proxy/access logging
  must omit sensitive query strings. Mail tables/backups are private credential
  data even though the eventual message is plain text.

## Configuration and operation

Keep these off until a migrated standalone target, sender and worker are accepted:

```dotenv
ORBIT_AUTH_PROVIDER=self-hosted
ORBIT_PUBLIC_SIGNUP_ENABLED=1
ORBIT_EMAIL_SIGNUP_ENABLED=1
ORBIT_AUTH_MAIL_WORKER_ENABLED=1
ORBIT_AUTH_MAIL_DAILY_LIMIT=50
ORBIT_SMTP_HOST=<authorized SMTP hostname>
ORBIT_SMTP_PORT=587
ORBIT_SMTP_SECURITY=starttls
ORBIT_SMTP_USER=<private SMTP username>
ORBIT_SMTP_PASSWORD=<private SMTP credential>
ORBIT_MAIL_FROM=<authorized bare sender address>
```

These are example placeholders, not saved runtime settings. The existing auth
database URL/verified TLS CA and separate auth signing secret remain required.
Use `tls` for an encrypted-from-connect SMTP endpoint, commonly port 465. A private
SMTP CA can be supplied as `ORBIT_SMTP_CA`; certificate verification stays enabled.
Missing/invalid sender, enablement or limit settings keep the email forms closed.

Regenerate the standalone bootstrap from current source: it now includes the mail
tables. Older saved candidate SQL/rehearsals are not upgrades for an existing
target. No live schema was altered. Review a dedicated migration before applying
this change to any future already-running self-hosted database.

Build both independent workers with `npm run build:worker`. The existing learning
worker keeps `.worker/main.mjs`; mail uses `.worker/auth-mail.mjs`:

```sh
npm run start:auth-mail
# Or one bounded scheduled pass, with private runtime variables already loaded:
node .worker/auth-mail.mjs --once
```

The mail loop checks every 30 seconds. Failed/retried/quota-limited scheduled
passes exit unsuccessfully. Run it under the future host's process manager and
monitor its counts. Setting a flag alone does not prove the worker/sender runs.

## Verification

- **531 automated tests pass**, including real Better Auth/Drizzle/PGlite signup,
  duplicate/verification handling, password reset/revocation/expiry, atomic queue
  failure, queue retry/recreation, concurrent claims and the durable daily cap.
- The built Next app passes signup → queued verification → verified sign-in →
  reset handoff/form → new password → old-session rejection, with disposable SQL
  and synthetic messages. The actual built mail worker also passes sending,
  redaction and failed-send retention/nonzero-exit checks with test transports.
- A separate real loopback SMTP test verifies encrypted delivery, rejects an
  untrusted certificate and refuses a server without STARTTLS before credentials
  or message data can cross the connection. No outside recipient was contacted.
- Production app/worker builds, TypeScript, focused lint and the existing learning
  worker interruption/restart regression pass. The new sender has no entry in the
  saved dependency-advisory report; the nine existing entries remain unresolved,
  including the critical Next.js entry. Do not describe the release as secure.
- The signup sent/resend view was inspected in the browser at desktop, tablet and
  phone sizes. Document width matched viewport width (excluding the scrollbar),
  and controls remained within their panel. Screenshots are saved under
  `work/self-hosted-public-auth/`; the recovery form was also inspected. Temporary
  viewport changes and the synthetic preview were cleared. Styles were preserved.

The read-only STE, authentication and React review skills were applied. References:
[Better Auth email](https://better-auth.com/docs/concepts/email),
[password authentication/recovery](https://better-auth.com/docs/authentication/email-password),
[Nodemailer SMTP](https://nodemailer.com/smtp), and the pinned library source.

## Still required before public launch

Real sender setup and inbox/spam/deliverability acceptance; real PostgreSQL/host
operation and mail monitoring; genuine owner migration and cross-account/device
acceptance; the blocked current-file recovery; release dependency security fixes;
and the optional self-hosted GitHub OAuth setup. No cloud/card action is needed
to continue the dependency fixes locally. This checkpoint does not activate
public signup, migrate current data or deploy the application.
