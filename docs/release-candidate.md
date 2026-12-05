# Orbit private release candidate — 20 October 2026

> Historical rehearsal below. Current delivery order is in [product-map.md](product-map.md);
> the live stack is Vercel + Orbit-owned auth + existing Neon PostgreSQL.
> Follow [the hosted checkpoint](hosted-processing-checkpoint-2026-11-02.md) and
> [private deployment checklist](private-deployment-checklist.md). Supabase/login/
> repository recommendations below are superseded; do not apply them to the current app.

The release scope now includes the [public landing and onboarding](landing-onboarding-checkpoint.md)
at the user's request, before deployment. [Vercel + Supabase + GitHub signup](free-launch-choice.md)
is the recommended free personal-beta path. Historical private-release results
below do not establish actual public OAuth or hosted acceptance.

The next milestone is the first independent private deployment. Optional features
are deferred until that deployment works. This is an invited-account release,
not a claim that every planned integration is ready for the public.

## Release source

Run `npm run package:release`. The result is `work/release/orbit-source.tar.gz`,
with a SHA-256 checksum and a per-file manifest. The package includes current
source, locked dependencies, tests, extension source and hosting definitions.
It excludes local credentials, certificates, learning records, development tool
state, installed dependencies and generated bundles. It does not publish anything.
The package checks included files against configured local secret values; this is
an additional check, not a guarantee against every possible secret format.

Build on the destination with Node 22.13 or newer:

```
npm ci --include=dev --no-audit --no-fund
npm run package:extension
npm run build
npm run build:worker
```

Set the exact HTTPS `ORBIT_APP_ORIGIN` before packaging the extension. Supply the
existing Supabase configuration and the existing `CREDENTIAL_KEY` privately in
the host settings. Do not regenerate the encryption key or migrate the existing
workspace again. `.env.example` describes the required variables. The web process
starts with `npm start -- --hostname 0.0.0.0 --port "$PORT"`. Frontend and API share
one origin; persistent records remain in Supabase.

## Launch sequence

1. Review the source package and choose the independent host. `render.yaml` is a
   prepared free-tier option, not a provisioned service. No paid resource is
   authorized. Provider selection and its sleep/usage limits must be confirmed
   before publishing.
2. Upload the reviewed source to a private repository and connect the host.
   Set private environment values through the providers' own settings.
3. Verify HTTPS sign-in, the existing Tracker, journal, editing and account
   isolation. Check the host's real proxy/cookie behavior; local tests do not
   establish this.
4. Download that host's extension package, pair once to the hosted account and
   verify a fresh capture, replay, timing and automatic editorial without an
   Orbit tab open. Preserve the existing local installation and queued captures
   until the hosted path is confirmed.
5. Enable the bounded background workflow only after confirming the account's
   free execution budget and spending limit. Both repository gates default off.
   Verify one hosted pass and its processing receipt before enabling its schedule.
6. Keep the local installation and a verified backup available for rollback.
   If a hosted acceptance check fails, disable the schedule and use the local
   app while fixing the failure. Both connect to the same private database;
   returning locally does not undo writes already made by the hosted app.

## Deferred work

- Codeforces device verification; do not describe it as verified from fixtures.
- Broader web-development learning flows and real selected-repository validation.
- Richer coaching/review quality evaluation and voice/motion refinements.
- Public onboarding, account lifecycle and a general multi-user launch audit.
- Interactive 3D landing page and Orby's interviewer mode.

No more cosmetic redesign is required before the private release. Latest local
verification is documented in the processing-status and sync-deadline checkpoints;
hosted acceptance remains a separate requirement.

## Rehearsal results — 20 October

The package was extracted into a separate directory with no private environment,
personal seed, preview hosting configuration or development updater settings.
A fresh locked install completed from the local package cache. Extension
packaging, the optimized Next build (including type checks) and the independent
worker build succeeded. All **494 tests passed in that extracted directory**.

The built production server passed the isolated sign-in checks: origin guards,
forged identity rejection, allowlisted login/cookies, denial of a second account,
session refresh, sign-out and external return-URL rejection. The built worker
passed process interruption, recovery, no duplicate idle inference, graceful
shutdown, failure reporting and deadline checks. These use synthetic transports;
they do not establish hosted uptime or actual provider behavior.

This rehearsal used local Node 26.4.0; the prepared host targets Node 22. The
destination build and actual HTTPS acceptance checks still have to run there.
Focused lint and whitespace checks passed. The source package excludes local
secret values detected by its packaging check. No source, secrets or records
were uploaded, and no hosting or scheduler resources were activated.

The rehearsal caught and fixed two release issues: the legacy Vite configuration
had a compile-time import of an excluded preview file, and the package omitted
SQL test migrations/empty source directories. The legacy configuration still
reads its existing file when explicitly used; native releases do not require it.
