# Background synchronization contract

This Site remains owner-private. Use a fresh native `get_site` response for the exact project ID recorded in `.openai/hosting.json`. Its service token authorizes the Sites dispatch boundary; it does not impersonate the user or authorize external account access. External credentials were independently supplied by the owner through encrypted private setup.

Send POST to the current published origin `/api/jobs`, with `OAI-Sites-Authorization: Bearer <fresh native service token>` and `X-Orbit-Service: 1`. Keep the token in memory and do not print, save, or place it in a URL. Read the JSON response, then use an authorized owner request to verify workspace revision, job statuses and connection health. No request body or user ID is required. Calls are bounded and retries use durable next-at timestamps.

Only configured integrations can succeed. Report conflicts and expired credentials for owner action. Do not approve recovery proposals, change private sharing, reveal code, modify source control, publish new versions, or upgrade AI billing. Routine runs should be quiet while unchanged; notify only actionable errors or required owner input.

Reminders are due at the owner’s configured times in Asia/Kolkata. The runner has a 30-minute delivery window and records a dated tag after delivery to prevent duplicate reminders. If no device subscription exists, no delivery is claimed. Half-hour scheduling covers the initial 07:00, 23:30, and Sunday 23:00 times. Changing to an arbitrary minute may require a tighter runner cadence.
