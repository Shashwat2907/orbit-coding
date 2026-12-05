# Local extension updates — 20 October 2026

The owner requested an end to repeated downloads, extraction, file replacement
and Reload clicks. They confirmed Arc still loads `~/Downloads/orbit-extension`.
That folder contained v0.8.11 when inspected. It is now updated in place to
v0.8.17 without changing the loaded path or browser storage.

An ignored machine-local configuration records the confirmed folder. Every
successful local package build copies validated assets into the existing Orbit
installation. A source watcher builds changes to extension/shared/domain files,
debounces edits, serializes builds and ignores its generated outputs. Failed
builds do not advertise a completed revision. The normal ZIP remains available.

Only the local mirrored manifest activates a development background wrapper.
Its revision is embedded when built; once a minute it compares a JSON marker in
the same installed folder. It never fetches remote JavaScript or executes data.
The ready marker is published after all copied files and the manifest. A failed
copy removes the marker; incomplete builds cannot trigger reload. A content hash
avoids reloading unchanged builds. Target checks reject other extensions,
overlapping source directories and symbolic links. Unrelated files are retained.

The browser reload waits for all LeetCode/Codeforces tabs and the popup to close,
and for background network/storage work to be idle. This deliberately prevents
interrupting calls, editor recording, submissions or chat drafts. It does not
force-refresh pages or clear storage. The relay alarm is now explicitly scoped
to its own name so updater checks cannot start extra sync passes. Existing
pairing, held owner-bound captures and normal queue retries remain unchanged.

Bootstrap requires one manual Reload because the old running worker does not
contain the updater. Arc computer-use access was not approved, so that installed
browser activation could not be performed or verified here. The same folder is
already prepared; no new download, extraction or pairing is required. Subsequent
build/reload behavior is covered by fixture tests, not yet an Arc device check.
The source watcher is a local development process and needs restarting after a
development-environment restart. Regular package builds still mirror updates.

Verification: all 477 tests pass; focused lint and diff checks pass. Packaging
validates twenty extension scripts for Chromium UTF-8/JavaScript syntax; the
generated development background wrapper also passes the Node syntax check.
The source watcher completed its initial build into the confirmed real folder.
The normal ZIP uses background.js while the installed development copy uses the
wrapper and a matching completed revision, with the same four permissions. Tests
cover stable/changed revisions, failed copies, invalid/symlink targets, busy UI,
coding tabs, pending background deliveries and alarm isolation. Installed Arc
auto-reload remains unverified until the owner activates the updater once.

STE skill decisions: distinguish a build/copy from an installed browser reload;
explain the one-time bootstrap and the safe idle boundary. This is a nonvisual
development workflow change; it introduces no UI or animation redesign.

Production distribution remains deferred. Chrome documents store updates and
managed self-hosting separately; an unpacked developer installation is not a
signed store update channel:

- https://developer.chrome.com/docs/extensions/develop/concepts/extensions-update-lifecycle
- https://developer.chrome.com/docs/extensions/how-to/distribute
