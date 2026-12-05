# Oracle personal host: setup and acceptance

Prepared 31 October 2026. No remote action has been executed by these files.
The owner selected Oracle, but console access/account creation remains a human
handoff. Keep the account Free Tier and use only eligible Always Free resources;
never upgrade to Pay As You Go or substitute trial credits/paid shapes.

## 1. Establish the real target

Inspect the account's home region, shape eligibility, remaining CPU/RAM/volume
allowances and actual console creation summary. Initial target: one A1 ARM64
Ubuntu VM, 1 OCPU, 4 GB memory and a 50 GB boot volume. Use a standard eligible
Ubuntu image; no paid/Pro/Marketplace image. Capacity may be unavailable. Stop
on a quota/capacity/cost conflict; do not select a paid fallback.

Use a dedicated SSH public key, restrict SSH ingress to the operator's source IP
and verify the server's host identity independently before sending secrets.
Never use disabled host-key verification. Begin with website ports closed; the
private rehearsal can use an SSH tunnel. PostgreSQL port 5432 and Node port 5173
must never have public OCI or host-firewall ingress rules. Public web traffic
eventually needs only the proxy's 80/443 ports, after HTTPS acceptance.

## 2. Prepare the host without uploading current learning data

Install OS security updates, a supported Node LTS version meeting package.json's
engine requirement, PostgreSQL, Caddy and a source-build toolchain. Confirm ARM64
support for the exact image/Node/dependencies. Node 24 LTS is the starting
candidate. Check official distributions/signatures and record exact versions;
do not pipe an unreviewed remote installer into a privileged shell.

Create an unprivileged `orbit` OS account without interactive SSH access. Place
the reviewed source in `/opt/orbit/releases/<release-id>` and use
`/opt/orbit/current` as the selected release. The release package contains source,
not private environment files, backups, Mac dependencies or Mac build artifacts.
Install with the project's locked/policy-controlled dependency workflow and
build web and worker on this Linux target. Validate dependency security findings;
the previous audit still had high/moderate entries requiring triage.

Keep service source read-only at runtime; create `.next/cache` for the service
account before installing `orbit.service`. Keep OS/database logs bounded. A
successful source build is not proof of real recovery, TLS or device acceptance.

## 3. Create our own database and private account

Use a new dedicated PostgreSQL database, not an Oracle managed database. Generate
the reviewed canonical schema using `scripts/prepare-self-hosted-schema.mjs` and
inspect it before installing it as the local database administrator. It rejects
an existing Orbit namespace rather than overwriting it. Do not apply historical
Supabase migrations or the explicitly rejected password-copy migration.

The application uses only `orbit_app` and `orbit_auth_app`; the administrator
connection never goes into Orbit's runtime configuration. Set those role
passwords privately and explicitly enable LOGIN after schema creation. Preserve
their NOINHERIT/no-superuser/no-schema-owner/no-bypass restrictions. Do not grant
the roles to each other.

Bind PostgreSQL to loopback. Configure its server certificate/private key and a
trusted certificate authority (CA); the server certificate must include the
actual loopback connection hostname in its subject alternative names. Require
encrypted password-authenticated connections (`hostssl`, SCRAM) for both app
roles. Keep database private-key permissions restricted to PostgreSQL. Supply
the trusted CA to both application connections; never set certificate verification
false or use `sslmode=disable` to make a failed connection pass.

Build `/etc/orbit/orbit.env` privately from `personal.env.example`: own auth,
private PostgreSQL object storage, exactly the preserved owner UUID, the original
workspace encryption key, a separate auth secret, bounded connection pools and
closed public/signup/mail flags. Use root ownership with group `orbit`, directory
0750 and file 0640, so the service can read but not change it. The file uses Node
env-file syntax; encode multiline CA PEM values correctly. Do not use shell
substitution to interpolate secret values into commands or write secrets to
systemd unit files.

On the operator's private terminal, run `scripts/private-owner.mjs create` with
this env file and the project's Node TypeScript support. Enter the new password
there, not in chat or command arguments. This creates the exact owner in the
empty directory. Account setup does not itself restore or assign learning data.

## 4. Recover before activating

Restore/reconcile the verified archives into the same UUID and original key.
The last local archive does not contain all newer source/replay bytes. Compare
the inventory explicitly, retain missing-evidence indicators, and preserve the
old source/archives; do not fabricate bytes or declare full recovery from SQL
metadata alone. Do not resume the retired cloud writer as a recovery shortcut.

Test the restricted learning/auth roles and object checks, original progress,
private account login/logout and operator password recovery. Make a new backup
containing database records, auth directory and private objects; protect it as
sensitive data. Perform a disposable restore and compare it. Keep a recoverable
encrypted backup outside this VM and protect encryption keys separately. A local
dump on the same boot volume alone is insufficient.

## 5. Activate and verify the full online journey

Choose a controlled public hostname; no domain purchase is authorized. A free
hostname option needs its own availability/DNS/control check. Set the exact HTTPS
origin in Orbit's private env, replace the reserved hostname in the Caddy template
and validate proxy configuration/certificate issuance before public activation.

Validate `orbit.service` on the actual systemd host and run the existing personal
configuration and real worker preflight checks. Start the service only after
schema, account and recovery checks pass. Its supervisor starts the web process
and one worker and stops the pair if either fails. The service's active state
alone does not mean readiness; verify sign-in and actual authenticated requests.
Public 80/443 ingress is opened only after the private deployment is ready.

Rebuild the extension for the hosted origin. Verify existing queued captures are
retained through the update and deliberately pair with the new signed-in host.
Check a fresh solve, journal source/replay, observed timing, editable editorial,
revision/roadmap completion and the same progress on a second device. Close all
website tabs and Codex, then verify the hosted worker completes due work. Reboot
the server and verify automatic service recovery and persistent data. Test an
offline queue/retry without creating duplicates or losing acknowledged events.

Keep hosted/device acceptance, missing historical source, voice/provider quotas
and deferred Codeforces checks explicit. Oracle may reclaim idle Always Free
machines; do not generate artificial traffic to evade that policy. Own hosting
does not guarantee uninterrupted free capacity or unlimited AI inference.

Official references rechecked for this preparation:

- [Oracle Always Free resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm)
- [Oracle account signup](https://docs.oracle.com/en-us/iaas/Content/GSG/Tasks/signingup_topic-Sign_Up_for_Free_Oracle_Cloud_Promotion.htm)
- [Supported Node release lines](https://nodejs.org/en/about/previous-releases)
