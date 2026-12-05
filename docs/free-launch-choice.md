# Free launch recommendation — 20 October 2026

The user has no domain or email-sending service and asked us to choose an efficient
free approach. Recommend Vercel Hobby + the existing Supabase Free project + GitHub
self-service signup. Keep the bounded GitHub Actions worker separate from web
requests. Do not buy a domain, start a Pro trial or enable paid services.

## Why this combination

| Option examined | Fit for Orbit | Decision |
| --- | --- | --- |
| Vercel Hobby | Native Next.js deployment, generated HTTPS `vercel.app` address, 300-second maximum with Fluid compute, frontend and APIs on one origin | Recommended for this personal, non-commercial beta. It has quotas and can have function startup delays; this is not an always-on or unlimited promise. |
| Render Free | Existing Node blueprint works with the prepared architecture, but web instances sleep after 15 idle minutes; no free persistent worker | Retain as fallback. It does not meet the user's preference to avoid the documented idle wake cycle. |
| Cloudflare Workers Free | Lightweight request model, but 10ms CPU per HTTP request and an adapter/runtime compatibility pass for the current Next/Postgres app | Do not delay launch with another backend migration. CPU time excludes network waiting, but SSR/JSON/auth costs still need measurement. |
| Always-free VMs / free-trial hosts | Potentially persistent compute, with capacity, billing verification, maintenance or trial-expiry tradeoffs | Not the fastest low-maintenance path for this release. Earlier research remains in hosting-alternatives.md. |
| Built-in Supabase email | Team-address-only sender; not a general public email service | Keep email signup disabled until a real sender is configured. Never disable confirmation to get around delivery limits. |
| GitHub through Supabase Auth | Public users create their own Orbit account using GitHub; no separate verification-email sender is needed for this path | Implemented as the launch signup method, with PKCE and profile/email-only scopes. Repository import permissions remain separate. |

Official sources checked: [Vercel Hobby](https://vercel.com/docs/plans/hobby),
[function duration](https://vercel.com/docs/functions/configuring-functions/duration),
[generated URLs](https://vercel.com/docs/deployments/generated-urls),
[function regions](https://vercel.com/docs/functions/configuring-functions/region),
[Render Free](https://render.com/docs/free),
[Workers limits](https://developers.cloudflare.com/workers/platform/limits/),
[Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp),
[GitHub login](https://supabase.com/docs/guides/auth/social-login/auth-github).

## Prepared configuration and remaining account actions

`vercel.json` uses one Mumbai function region near the existing database, a bounded
240-second API limit and a small connection pool. Fluid compute must be enabled
for that duration on Hobby. `build:hosted` requires the actual stable HTTPS origin
before packaging the extension and building the app; it rejects localhost.
The actual Vercel adapter build, connection count under scaling and hosted journeys
remain to be checked. No service or source upload has happened.

1. The owner needs free GitHub and Vercel accounts. Register one GitHub OAuth App
   with callback `https://gcduukmpipmgmzfbthfr.supabase.co/auth/v1/callback`.
   Put its client ID/secret privately in Supabase → Auth → GitHub provider settings.
   Do not put the secret in the frontend, source archive or this chat.
2. Set the stable production URL as Supabase's Site URL and allow the exact Orbit
   `/auth/confirm` callback and its supported return-path queries. Retain needed
   localhost development entries. Use explicit production URLs, not an unrestricted
   wildcard for arbitrary preview domains.
3. Set `ORBIT_PUBLIC_SIGNUP_ENABLED=1`, `ORBIT_GITHUB_LOGIN_ENABLED=1`, and
   `ORBIT_EMAIL_SIGNUP_ENABLED=0` on the web host after the GitHub provider is ready.
   Existing email/password accounts keep their normal sign-in. Public email signup
   and recovery need separately configured SMTP before enabling their flag.
4. Supply existing server secrets privately and preserve the existing encryption
   key. Use the prepared private source package; do not upload the development tree.
5. In public mode, the worker reads verified non-anonymous Auth IDs through the
   server-only directory API, then processes only already-created owned workspaces.
   It never initializes users or reads learning data with the Auth admin key.
   Banned accounts are skipped. Discovery is paginated and bounded to ten pages
   of 100 accounts; exceeding the bound fails visibly rather than silently omitting
   users. Candidate order is shuffled to reduce fixed-order starvation; that is
   not a latency/fairness guarantee. It re-discovers users on later passes.
6. Set the background workflow's `ORBIT_PUBLIC_SIGNUP_ENABLED` repository variable
   to `1` only with the public account mode. Check the account's remaining free
   Actions budget and hard spending settings before enabling both schedule gates.
   Its two-hour schedule is not immediate AI processing or unlimited capacity.
7. Verify a new real GitHub account through signup → empty private workspace →
   setup → hosted extension pairing → first capture → background editorial, plus
   cross-account denial. Do not claim production acceptance from local fixtures.

Vercel Hobby is restricted to personal, non-commercial use. If Orbit becomes a
commercial service, reconsider the plan before that launch. Free limits may pause
service; the recommendation does not promise cost-free unlimited scaling.
