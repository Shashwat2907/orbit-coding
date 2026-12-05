# Private Vercel release — 1 November 2026

## Target and boundaries

- Verified existing Hobby team: `shashwats-projects-c93911ff`.
- New project: `orbit-personal`, private source, Node 22.
- Live web origin: `https://orbit-coding.vercel.app`.
- Existing Neon learning records, private objects, own-login account, owner UUID,
  authentication secret and encryption key are reused. No database migration,
  replacement account, paid service or public signup is part of this release.
- Secrets are sent through CLI standard input to production settings, never
  command arguments, source uploads or printed logs.
- Standard Vercel deployment protection remains enabled. Orbit's own login and
  device grants protect learning data at the production domain.
- The local server remains stopped. The scheduled worker is not enabled by a
  web deployment; its measured, free schedule remains a separate release gate.

## Hosting compatibility

The build prepares both Chromium and Firefox/Zen packages for the exact HTTPS
origin. Source v0.8.23 retains the installed add-on identity. The currently
installed signed v0.8.22 remains valid locally; the new Firefox package needs
Mozilla signing before permanent hosted use. An unsigned ZIP is not a signed XPI
and does not provide automatic browser updates.

Vercel's function payload limit is 4.5 MB. Website export/restore now negotiate a
gzip transfer while downloaded backups remain ordinary JSON. Legacy plain JSON
requests remain accepted. Authentication runs before decoding an upload. Both
compressed and decompressed streams have bounds, and malformed gzip/JSON fails
before restoration reads or writes. Existing revision and restore validation
remain in place.

- Decoded JSON bound: 20,000,000 bytes.
- Compressed hosted transfer bound: 4,000,000 bytes, below the provider limit.
- Actual prior website backup: 3,912,026 JSON bytes; restore envelope compresses
  to 551,832 bytes. Its missing-source disclosure is preserved.
- A poorly compressible archive can exceed the hosted transfer bound even below
  20 MB decoded. It produces an explicit error and needs a smaller archive or the
  local recovery tooling. Compression does not promise arbitrary 20 MB uploads.

The first hosted build compiled, but packaging expected `.next` rather than this
project's `.next-standalone` directory. The Vercel output setting now names the
actual directory. The package engine also constrains Node to 22 rather than
silently choosing a future major version.

`.vercelignore` excludes local state, environment files, generated build output,
dependency folders and prebuilt extension packages. Only the hosted builder
recreates those packages. The source-only upload is checked separately against
the existing secret values. Build output is never a substitute for a source
upload audit.

## Evidence and open checks

- Full automated suite after backup transport changes: 621 passed, none skipped.
- Additional hosting/package regression checks pass; TypeScript and targeted
  lint pass. The isolated hosted-origin build passes locally.
- Private receipts/logs are under `work/vercel-private-2026-11-01/`; no account
  secrets or workspace contents are included in this document.
- Remote Node 22 production build is ready:
  `dpl_HrX4qnGT6otKi5UoJKnwVtm6S2Ej`. The same tested artifact was promoted;
  promotion did not rebuild it. The earlier failed packaging build received no
  daily-use traffic.
- Eleven protected-deployment checks passed: welcome/sign-in render, anonymous
  Tracker redirects, history/usage/export deny anonymous reads, own-auth health
  and empty session succeed, unpaired device access fails, foreign-origin login
  forms fail and direct signup stays closed.
- Direct requests to the final domain independently confirm those public
  entry/auth boundaries. Private responses use `private, no-store`; anonymous
  Tracker redirects to Orbit's own sign-in form. Auth initialization also checks
  the restricted authentication database role on the hosted server.
- Actual HTTPS owner login and Tracker contents are awaiting the owner's Zen
  check. Installed-device capture, a due independent background job and
  cross-device use also remain open. The web release is live, but the full
  personal-release acceptance gate is not yet complete.

Provider references: [function limits](https://vercel.com/docs/functions/limitations),
[deployment protection](https://vercel.com/docs/deployment-protection),
[Hobby plan](https://vercel.com/docs/plans/hobby).

## Canonical address cleanup

The owner requested a professional address before further acceptance. The first
candidate, `orbit-workspace.vercel.app`, was already owned by another project and
was not reassigned. `orbit-coding.vercel.app` was available, added and verified
without buying a domain or changing the plan.

The canonical-origin setting and both extension packages were rebuilt for the
new address in `dpl_2XQxgCU4MVHCG3TKL59VGjC5hrzs`. Eleven staged checks passed
again. The final domain independently serves welcome/sign-in, denies anonymous
history access and reaches the own-auth database. An empty form with the correct
Origin produces the expected invalid-input redirect at the new domain without
submitting a password. The downloaded Firefox package passes CRC and its manifest
has v0.8.23 plus the exact new host permission.

The original `orbit-personal-eight.vercel.app` address now has a 308 redirect to
the canonical domain. Account identity, database records and encryption keys were
preserved. A new domain has its own browser cookies; existing Orbit credentials
apply, but an old-domain session cookie is not copied across domains.

The owner reported no other issue while requesting the URL change. Full signed
hosted-Zen delivery, independent scheduling and two-device acceptance remain open.
