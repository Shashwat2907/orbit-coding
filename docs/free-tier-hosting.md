# Free-tier hosting constraint — 16 October 2026

The user requires free services for the current release. Do not activate paid
plans, add-ons, worker instances, top-ups or paid inference. Future scaling is a
separate user decision, not authorization to upgrade automatically.

## Current verified setup

- Supabase organization metadata confirms `plan: free`, `tier: tier_free`.
- Existing Auth, the restricted Postgres login, private runtime tables and private
  object bucket use that project. No plan or paid resource was added.
- The reviewed migration copies 651,813 referenced file bytes. Its operator command
  refuses transfers above 50 MB until free-tier usage is reviewed. This is an
  admission limit for this migration, not a live usage monitor or provider quota.
- The remaining leaked-password-protection notice concerns a Pro-only feature.
  It is not enabled. Existing exact-origin guards, verified Auth identity, a private
  allowlist, forced row security and private objects remain in place.

## Hosting selection reopened — 17 October

The user asked for alternatives without Render-style idle wake delays. Render's
prepared blueprint is a fallback, not a final selection. See
[the researched alternatives and decision gates](hosting-alternatives.md).
No migration or account/billing setup follows from the research alone.

## Prepared Node hosting fallback

Keep Supabase for persistent records/files. A free Render **web service** remains
the prepared fallback for the independent Node app. Do not use Render's expiring free database or its
ephemeral web filesystem for learning data, credentials or replay persistence.
Secrets must be supplied as server settings; the local private environment is
not an artifact to publish or commit.

Render's free web service sleeps after 15 idle minutes, can take about a minute
to start again, and does not include free background worker instances. Consequently
the release must use bounded scheduled worker passes (`--once`) on a separately
chosen free scheduler, with saved jobs/leases/retries in Supabase. Scheduled work
does not need a coding tab or an agent, but its cadence and cold-start delays are
not real-time guarantees. Do not use uptime pings as a substitute for a scheduler.

The portable worker already supports a single pass and durable status. Hosted
scheduling, secure credential delivery, account-level execution-minute limits and
an actual closed-tabs run are still pending. No scheduler or Render service was
created by the migration. Evaluate the chosen scheduler's current free limits
before enabling a schedule; do not assume it is unlimited or silently billable.

## Provider and operational limits

Application AI request allowances are independent of Google quotas and billing.
Retain the user's unpaid Gemini project requirement; a generic API key or an app
request counter alone cannot prove that a provider account has billing disabled.
No model request is needed for migration or recovery verification. Missing quota
keeps analysis pending rather than upgrading a provider plan.

Before hosting: set spending restrictions/disable automatic top-ups where the
provider supports it, verify the actual account settings, document free storage,
egress and execution limits, and retain private downloadable recovery archives.
Exceeding a free allowance must pause the affected work or surface a clear status.
Do not promise an indefinitely free, always-on, multi-user service.

Sources: [Render free services and limits](https://render.com/docs/free),
[Render worker model](https://render.com/docs/background-workers),
[Supabase password security](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection),
[Supabase storage bandwidth](https://supabase.com/docs/guides/storage/serving/bandwidth).

## Prepared configuration — 17 October

`render.yaml` defines one free Node web service, with automatic redeployment off.
It creates no database, disk, background worker or cron resource. Its HTTP health
check uses the sign-in page; this confirms the app responds, not that provider sync
or database writes work. No service has been created from the file.

`.github/workflows/orbit-background.yml` prepares a separate standard Linux runner
for one pass every two hours. It has no pull-request trigger, only read access to
repository contents, pinned official actions, no dependency/artifact cache, no
persistent checkout credentials and a four-minute job deadline. Live secrets are
passed only to the final processing step, after installation and build. Each pass
has a 120-second execution allowance plus graceful cleanup; durable claims and
leases retain recoverable progress if interrupted. Failed ticks or execution
limits return failure. A successfully completed pass may still have pending or
provider-failed jobs; inspect the account receipt and job statuses too.

Both repository variables must be explicitly `true` before even manual dispatch
can allocate the processing job:

- `ORBIT_BACKGROUND_ENABLED`
- `ORBIT_FREE_ACTIONS_BUDGET_CONFIRMED`

They are not set here. The second gate is an operator attestation, not a billing
API check. Before setting it, verify a zero-dollar Actions spending budget that
**stops usage**, review existing account usage and confirm standard Linux runners.
GitHub Free currently includes 2,000 private-repository minutes per month. A
31-day two-hour schedule requests 372 passes, or 1,488 minutes at the four-minute
job allowance before billing rounding/cleanup, manual retries and other workflows.
This estimate does not enforce a free allowance. The provider's hard spending
stop is essential; the schedule must not be enabled with unbounded paid overage.
No cache or artifact storage is requested by this workflow.

This cadence permits up to 12 due AI jobs per account/day through scheduled passes,
within the app's separate analysis limit. It is not real-time delivery. GitHub may
delay or omit a scheduled invocation; downtime is caught up on later passes.
Interactive website processing remains separate. Device capture posts directly
to the backend but cannot create new editor observations after its coding tab closes.

### Configuration handoff when deployment is authorized

1. Use a reviewed private source repository without ignored configuration, private
   seed, archives, replay data or generated deployment output. This checkout has
   no remote configured yet; nothing has been uploaded.
2. Apply the free web blueprint. Supply the existing restricted database URL,
   verified CA, private Storage secret, public project settings, exact allowed
   account ID and **preserved** encryption key as Render server settings. Set
   `ORBIT_APP_ORIGIN` to its actual HTTPS address. Do not regenerate the key.
3. The build packages the extension for that exact HTTPS `ORBIT_APP_ORIGIN` before
   building the app. Download the ZIP from the hosted app, select Hosted Orbit and
   pair from its signed-in page. Verify sign-in, migrated progress, notes/editorial
   writes, replay and new capture. Local grants remain bound to localhost; earlier
   queued captures are retained for their original owner/origin. See the
   [hosted-device checkpoint](hosted-device-checkpoint.md).
4. Configure the worker repository secrets named in the workflow. The worker
   decrypts each owner's saved provider key; no shared Gemini key belongs in the
   workflow. Shared Google OAuth client settings are optional until Sheets setup.
5. Obtain the explicit real-processing approval and verify unpaid Gemini project
   status. Run one bounded pass, inspect its durable receipt and learning changes,
   then enable the schedule only after the zero-spend budget gate is verified.
6. Test restart, provider quota deferral and backup/restore after new real work.
   Confirm a later scheduled run with all Orbit/coding tabs and Codex closed.

The schedule and Render file are prepared and parser-tested, not hosted-tested.
The migration/account checks do not establish installed-extension or deployed
closed-tabs operation. The first live pass was blocked by automatic approval review. No workaround was
executed. On 17 October the user explicitly approved automatic processing of
existing/future captured submissions with the configured unpaid Gemini project:
current/previous code, statement and up to six related coaching messages, private
saved results, at most one due AI job per pass and preserved personal editions.
The approved real bounded pass completed and preserved existing attempts, notes
and editions. It consumed no AI allowance because no request was due. This is
not acceptance of fresh AI output or a hosted schedule. Publishing or uploading server
secrets remains a separate hosting step.

Additional sources: [GitHub included Actions usage](https://docs.github.com/en/billing/concepts/product-billing/github-actions),
[hard spending stops](https://docs.github.com/en/billing/concepts/budgets-and-alerts),
[workflow schedules](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#onschedule),
[Render blueprint fields](https://render.com/docs/blueprint-spec).
