# Connection form recovery — 7 November 2026

Connection setup now has its own provider-keyed component and local state. A
failed save leaves entries in the open form and explains the recovery there.
An earlier successful save closes the form only when no later edits exist.
Otherwise, it confirms that the earlier values saved and the later edits still
need saving. Completion after unmount cannot close a newly opened provider.

Unsaved secret fields remain only in the open component; closing and reopening
starts with blank secret inputs. They are not added to local/session storage,
workspace drafts, URLs or exports. Blank fields retain existing server values.
An in-flight write may still finish after closing, as before; there is no silent
automatic retry of a credential/provider operation with an uncertain outcome.

The storage-readiness request is cancellable, has a 15-second deadline and an
explicit Retry status action. It runs on opening or an explicit relevant refresh,
not every workspace revision. New attempts/chats do not cause that extra read.
Save/verify and immediate consent/repository/calendar controls share a local
in-flight guard. Existing provider, encryption, owner validation and API payloads
are preserved. No new credential or real provider action was used for verification.

## Design decisions and evidence

Applied the read-only STE and better-ui instructions, Impeccable hardening and
craft floor, and the React quality guidance. This is a functional refinement of
the graphite/porcelain interface. The dialog keeps its existing entrance, close,
focus return and reduced-motion behavior. No new interaction animation was added.
Inputs use 16px text, actions and toggle rows have 44px minimum targets, and
feedback/labels wrap within the existing scrolling dialog. Recovery is stated
in text rather than relying on color or motion.

| Severity | Location | Before | After | Why |
| --- | --- | --- | --- | --- |
| High, resolved | Connection save | Errors appeared behind the modal | Local feedback and explicit repeat action | Failure is visible where the user can correct it. |
| High, resolved | Delayed completion | Newer typing or a later provider form could be closed | Edit-version and mount guards | A completed earlier request cannot discard later input. |
| Medium, resolved | Storage readiness | Failures disappeared; reads repeated on unrelated revisions | Timeout, retry and scoped read lifecycle | Unavailable status stays distinct from unavailable storage. |
| Medium, resolved | Concurrent controls | Repeated clicks/toggles could overlap writes | One in-flight action per open form | Preserve existing payload order and recovery. |

Approve for this changed surface; no claim of a complete Profile/settings redesign.

## Verification

- 788 automated tests pass. Nine new component tests cover retry/draft retention,
  delayed saves, later forms, duplicate clicks, provider rejection, read timeout,
  unmount/reopen, existing selection payloads and invalid usernames. Existing
  endpoint ownership, blank-key preservation and repository validation tests pass.
- TypeScript and focused new-component/test ESLint pass. Impeccable detector:
  no findings for ConnectionDialog and the changed WorkspaceApp wiring.
- Actual WorkspaceApp/current CSS with synthetic-only connections: desktop
  1280×720, tablet 820×1180 and phone 390×844. Failed save visible, Enter retry
  closes after success, seven-second delayed save preserves later username,
  reopening clears unsaved secret inputs, no page/dialog horizontal overflow.
- Phone actions/toggle rows measured at 44px; tablet fields at least 46px with
  16px text. Existing dialog focus/close controls remain. Preview stopped,
  agent-created tab closed, viewport reset.

Receipts/screenshots: `work/connection-forms-2026-11-07/`. Real credentials,
production account handles, provider permissions and stored selections were not
changed for this check. Real provider acceptance remains dependent on its service
and the user's saved access; this is not a connectivity guarantee.

Availability preferences, identity text overflow outside the form, and the full
website redesign remain separate work. Editorial generation stays on; polishing
and Resources remain deferred.

Live at https://orbit-coding.vercel.app/?view=profile. Deployment
`dpl_7TnHB1GCL5QVbSFe92d6HkT6yzfd` is READY and assigned to the canonical domain.
39 staged checks and 34 live checks passed. Rollback deployment:
`dpl_GBfZ5zS9CvRk8QiYJJiei4xovM7q`. A 30-minute error/fatal log query returned no
matching entries; this is a limited observation, not an availability guarantee.
The automatic approval review usage failure on the first live-check attempt was
resolved by retrying through the normal approval path. Chrome v0.8.25, signed Zen
v0.8.24 and the installed Safari app remain unchanged. Release receipt:
`work/connection-forms-2026-11-07/release.json`.
