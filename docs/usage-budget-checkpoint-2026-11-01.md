# Durable database usage and optional-work guard — 1 November 2026

This completes the implemented usage guard portion of milestone 1b in the
[product map](product-map.md). Compare with real provider consumption during
normal use before claiming free-tier suitability. Private deployment preparation
follows; editorial polish and Sheets are not reopened.

## Behavior

- Owned learning-database transactions count the JSON size of returned rows,
  successful query results and transactions, including reads from failed work.
  The meter stores totals only: no SQL text, row contents, parameters, source,
  passwords, email addresses or API keys are retained by accounting.
- A separate forced-RLS table stores cumulative counter sessions by owner and
  UTC month. Cumulative monotonic upserts make retrying a lost acknowledgement
  idempotent. New processes/counter sessions contribute to the same owner total.
  Clock-month changes use a new period; no progress/settings edit resets usage.
- Observations batch without timers/keepalive, normally after 256 KB or a minute
  of activity. An explicit status check and worker close flush pending counters.
  The connection is released before flushing, avoiding a one-connection deadlock.
  Concurrent flushes serialize and evicted counter sessions get fresh identities.
- A counting failure does not turn an acknowledged capture into an error. The
  accounting state becomes unavailable and optional work waits. Failed flushes
  back off instead of repeatedly retrying on every query.
- The personal profile uses a **1,000,000,000-byte app budget** per UTC calendar
  month, warns at **700,000,000** and pauses optional work at **900,000,000**.
  These are app settings, not the provider's plan or billing limits. The same
  aggregate covers the owner's website and worker processes.
- The sync guard checks before loading history, refreshing providers, generating
  analyses, creating automatic proposals or running optional reminders. The existing
  bounded replay-retention cleanup still runs during a budget pause as essential
  privacy/storage maintenance, without loading whole workspace history.
  Deferred jobs/progress/AI allowances are unchanged. Worker receipts show a pause
  instead of success/failure, preserve the last real completion and schedule a
  later check, no later than the next UTC month boundary.
- Interactive requests and capture delivery remain available and can still
  consume allowance. Automatic editorial generation is enabled normally and
  respects this guard just as it respects existing AI quota guards.
- Profile → Background processing includes usage state, budget/thresholds and
  measurement limits. Unavailable data is not shown as a healthy zero. The
  private `/api/usage` endpoint derives its owner from authentication; query-string
  owner values cannot select another account. The panel does not start AI work.

## Verification and activation

615 tests pass with none skipped, including native PostgreSQL ledger persistence,
RLS/public/foreign-owner denial, lost acknowledgements, restarts/month changes,
concurrent flushes, bounded buffers, outage/backoff/recovery, connection release,
endpoint authentication, paused-worker invariants and rendered warning states.
TypeScript, focused lint, web and independent worker builds pass. Responsive
styles/layout are unchanged; physical-device visual/microphone acceptance is not
claimed from static rendering.

The schema was applied first to the existing `restore-check` Neon branch and
then to the current branch. Live catalog checks show forced row security,
owner-scoped app SELECT/INSERT/UPDATE, no app DELETE and no PUBLIC access.
No account, password, existing learning row, private file, role membership or
provider plan was changed by this installation.

The private personal configuration now enables accounting. One real revision-only
read persisted **220 estimated bytes / one transaction**. A separate fresh process
read exactly that saved total. No workspace save or AI request was performed by
the probes. This is a new measurement start, not the month's complete usage.
A separate provider API snapshot reports **123,218,734 transfer bytes** for the
project consumption period **1 November–1 December 2026 (UTC)**. It includes
project traffic before this meter was enabled and a wider scope than app-only
returned JSON. The 220-byte app probe is not claimed as total November usage or
as a byte-for-byte match to that provider snapshot. Normal-use calibration remains.
The website and worker remain stopped as requested; the built panel/guard activate
on the next normal start. The approved Zen extension is unchanged.

## Coverage limits

- JSON result size is **not wire bytes or a provider bill**. Auth-role traffic,
  unscoped readiness queries, SQL/transport/TLS overhead, accounting queries and
  other apps/projects are excluded. Byte arrays can be larger in JSON than their
  wire/storage representation. Failed statements without returned rows are not
  counted as successful query results.
- Earlier usage is not reconstructed. A process can lose an unflushed tail if the
  host ends it before a flush; this matters especially for suspended serverless
  instances. Warning/headroom and provider reconciliation remain necessary.
- The guard pauses optional work; it does not block core reads/uploads or impose
  the provider's hard cap. Free-plan exhaustion remains possible from other traffic,
  interactive actions, cold starts or restoration of older accounting data.
- The existing recovery bundle/website export is not a full database backup.
  Preserve accounting in a complete database backup or reconcile provider usage
  after recovery before resuming optional processing.
- This is one-owner accounting. A public multi-user launch needs project-wide
  limits and abuse controls rather than multiplying this allowance per account.

## Release preparation included

Inactive Render/Vercel templates and the dormant Actions worker now explicitly use
Orbit-owned auth, PostgreSQL objects and these guards. Removed stale Supabase and
Google Sheets credentials from those templates. Public signup/email/OAuth stay off;
no paid resources, scheduler or host were enabled. README and the source archive
now point to the current product map and [private checklist](private-deployment-checklist.md).

Evidence is in ignored `work/usage-budget-2026-11-01`: test/type/lint/build logs,
`live-usage-probe.log` and `fresh-process-usage.log`. The user's skills folder was
read only. Applied STE and the Neon database/egress workflow; no visual redesign.
