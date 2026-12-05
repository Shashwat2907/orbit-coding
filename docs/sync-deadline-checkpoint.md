# Bounded sync and cancellation — 20 October 2026

The prior status checkpoint exposed recurring waits for another sync reservation.
The old runtime log contained successful passes and recoveries, but also minutes
of waiting and one database serialization conflict. Those observations do not
identify the cause of every wait. Source inspection did establish a gap: ordinary
web and continuous-worker syncs had per-request timeouts and renewable leases,
but no overall work deadline. Only the separate scheduled-worker process had a
whole-execution deadline.

Sync work now has a default three-minute monotonic deadline. A shorter internal
timeout is available for deterministic acceptance tests; it is not accepted from
HTTP request bodies. The bounded work is separate from lease ownership, allowing
a still-valid holder to record a fenced timeout/retry receipt before releasing
its own reservation. An uncooperative losing promise cannot keep the caller
waiting forever. Later work guards stay aborted; durable commits retain the
database token fence. Existing reservations belonging to another process are
never stolen, shortened or deleted by this fix.

Completion bookkeeping runs only after the bounded work succeeds, outside the
losing work continuation. A late discarded task cannot publish a success receipt
over its timeout. Checkpoints recheck cancellation after loading concurrent state
and before beginning their save. Earlier committed provider results, notes and
personal editions remain. A timed-out AI request keeps its durable claim and
allowance rather than assuming the provider did no work. Normal claim expiry,
attempt limits and retry backoff govern recovery.

Codeforces process-local request spacing now uses a cancellable serial wait.
The caller/network timeout includes the wait; cancelled requests do not fetch or
reserve empty future slots. Other providers do not wait in that queue. This is
still process-local coordination, not a cross-process provider quota service.
Reminder delivery receives the pass signal and checks it before each device;
cancellation stops starting subsequent deliveries.

The work deadline is not an exact wall-clock bound for database bookkeeping,
renewal cleanup or process shutdown. Existing database query/lock timeouts still
apply to those operations. Cancellation cannot undo a provider request or push
already accepted by the external service. An in-flight immutable storage write
can settle; its result cannot bypass lease fencing to overwrite newer progress.
At-least-once retry and conservative allowance accounting remain intentional.
The scheduled free-worker execution deadline can end a process earlier than the
three-minute ordinary pass limit.

## Verification

- All 490 tests pass. New cases cover a non-cooperative timeout, caller abort,
  preserved partial checkpoints, retry receipts, reacquisition, a late result
  blocked after replacement ownership, an interrupted AI claim/allowance and a
  single later saved answer, cancelled Codeforces waiters and push cancellation.
- Focused lint, production app/type checking, worker build and diff checks pass.
- The built-worker process harness passes actual process termination/restart,
  durable claim recovery, preserved code/notes/personal editions, no repeated
  inference on an idle restart, SIGTERM cleanup, nonzero failed-run exit status
  and the stricter scheduled execution deadline. All transports in that harness
  are local fixtures; no live provider request or owner record was used.
- The local app and worker were gracefully restarted with the verified builds.
  The app responds normally, and the initial worker tick respected the saved
  not-yet-due schedule. A read-only account check showed the last successful run
  and the thirteen existing Sheet setup jobs; no manual sync or AI request was
  triggered for this verification.
  Its next ordinary tick completed successfully with zero failed accounts. This
  verifies a resumed cycle, not sustained uptime or real fault-injection recovery.

No UI, extension permissions, schema/RLS, hosting or paid-service configuration
changed. STE skill decisions distinguish the three-minute work cancellation from
cleanup time, preserve uncertainty about external execution and separate fixture
recovery from installed-device latency. No new responsive or motion claim is
made because this checkpoint changes no presentation.

Remaining gates: sustained runtime observation after this change, a genuine new
solve's end-to-end delivery time, the explicitly deferred Codeforces device
journey and real resource/list/development acceptance. Hosting and late landing/
interviewer work remain deferred.
