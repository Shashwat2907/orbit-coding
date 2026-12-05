# Hosting alternatives with less idle-start delay

Reviewed official documentation on 17 October 2026. Research only: no service,
account, billing method, migration, secret upload or deployment was created.
Render is now a prepared fallback, not a final hosting decision.

| Candidate | Idle-start behavior | Fit and free-tier boundary | Decision |
| --- | --- | --- | --- |
| Cloudflare Workers | Isolates avoid the VM-style sleep/wake model. This does not guarantee zero end-to-end latency. | Next.js has a documented Workers deployment path. Free execution has a 10 ms CPU budget and other limits; Orbit's server rendering, private-storage access and transactions must be measured. | Most promising managed low-startup candidate; compatibility and workload proof required. |
| Oracle Always Free VM | Can keep the current Node web app and worker running; no routine per-request VM wake while running. | Capacity may be unavailable. Idle free compute may be reclaimed. Operating-system patching, HTTPS, restarts and monitoring become our responsibility. | Closest fit to the current runtime if a genuinely free eligible instance is available. Not an availability guarantee. |
| Google Compute Engine free allowance | A running VM avoids per-request server wake. | Eligible e2-micro use is limited to specified US regions and monthly allowances. A billing account is required and overages can be billed. | Conditional research option; not the default under the strict free-only constraint. |
| Koyeb Free | Automatically scales to zero after one idle hour; disabling that is unavailable for Free. | Moving there does not remove the user's core complaint. | Exclude as the no-sleep alternative. |
| Fly.io | Runtime behavior is configurable, but the introductory offer is a short trial. | Trial is 2 machine hours or 7 days, whichever comes first; it is not ongoing free hosting. | Exclude from an enduring free-only plan. |
| Render Free | Sleeps after 15 idle minutes; wake can take about a minute. | Prepared Node configuration already exists. | Keep as fallback, not a no-cold-start recommendation. |

Sources: [Cloudflare runtime model](https://developers.cloudflare.com/learning-paths/workers/concepts/workers-concepts/),
[Workers limits](https://developers.cloudflare.com/workers/platform/limits/),
[Next.js on Workers](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/),
[Oracle Always Free, including idle reclamation](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm),
[Google free program and billing requirements](https://docs.cloud.google.com/free/docs/free-cloud-features),
[Koyeb scale-to-zero](https://www.koyeb.com/docs/run-and-scale/scale-to-zero),
[Fly trial limits](https://docs.fly.io/about/free-trial),
[Render Free](https://render.com/docs/free).

## Decision method

Do not migrate the working app because a provider advertises fast starts. Compare
an isolated compatibility build and representative requests first:

1. Cold/idle first response and warm response, including real authentication and
   a bounded database read. Measure from India and through the extension path.
2. Tracker, journal, replay, search and saved editorial response size/CPU/memory.
   Isolate runtime overhead from the time an external AI provider takes to answer.
3. Required Node APIs, TLS-verified Postgres transactions, ownership context,
   private Storage, cookie handling, device CORS and token audience. Never substitute
   the frozen legacy Sites runtime or relax ownership to pass a compatibility test.
4. Node worker availability separately from web requests. Cloudflare HTTP success
   does not prove its free scheduled CPU budget can run the existing worker.
   Retain a separate bounded worker if needed. An eligible continuously running VM
   could host both, subject to capacity and operations acceptance.
5. Hard cost containment, ongoing free entitlement, bandwidth, region, account
   eligibility, maintenance and recovery. A trial or budget alert is not a hard cap.
6. Compare against the current Node baseline and record evidence. Only then select
   the actual origin, build its extension and prepare a concrete deployment handoff.

The current recommendation is to investigate Workers compatibility and eligible
Oracle compute before committing to Render. Which is viable for Orbit is not yet
verified. A fast static landing page alone does not fix a sleeping private API.

## Remaining latency outside the host

Supabase's Free plan lists pausing after a week of inactivity. Changing the web
host does not remove that independent availability boundary. Model response and
speech generation also take time even on an already-running backend. Separate
those stages in measurements rather than promising instant responses everywhere.
Keep pending captures/jobs durable and show honest connection/processing states.
[Supabase Free availability](https://supabase.com/pricing)

Preserve the user's free-only requirement. No paid service, billing upgrade,
artificial keepalive or hidden trial-to-paid transition is part of this plan.
