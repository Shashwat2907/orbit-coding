# Oracle Always Free preparation

Status: account signup required; no tenancy, instance, network, access grant,
source upload or data migration has been created by this preparation.
**Paused by the owner — 31 October:** skip the Oracle/Azure hosting options and
continue independent implementation. Preserve these unapplied templates; do not
restart signup or pursue another provider without new direction.
Payment-card eligibility is still unresolved.
Do not keep retrying signup, create another account or provision resources.
The prepared host files remain usable if the owner later gains an eligible
account. No other provider has been selected or activated.
**Resumed by the owner on 31 October 2026:** Oracle is the selected hosting
target. Account/console access is still unverified; the earlier 28 October card
verification obstacle must be resolved privately by the owner. Selecting Oracle
does not establish account access, free capacity or a completed deployment.
The user authorized Oracle setup on 28 October 2026 under a strict zero-cost
constraint. That authorization does not enable paid upgrades or an application
cutover before the remaining functionality and recovery checks are complete.

## Account handoff

Open https://cloud.oracle.com/ and sign in. If there is no existing Oracle Cloud
account, use Sign Up and create one Free Tier account. The owner must enter their
password/payment verification privately and review the account terms. Do not put
these values in chat, source, screenshots or setup notes. Stay on Free Tier;
do not upgrade to Pay As You Go or rely on the temporary trial credit.

The home region is selected during signup. Always Free compute/storage must be
in that home region, and capacity is not guaranteed. Choose an available suitable
home region carefully; do not assume adding a later region provides free capacity.
The console must be inspected after signup to establish actual account limits.

## Proposed initial machine (not a provision request)

| Setting | Proposed value / required check |
| --- | --- |
| Purpose | One personal Orbit website/backend, own authentication, PostgreSQL and worker |
| Shape | VM.Standard.A1.Flex, only if marked Always Free eligible in this tenancy |
| CPU / RAM | Start with 1 OCPU / 4 GB RAM; confirm remaining account-wide allowance and measure runtime/build use |
| Region | Account home region; availability domain with actual free capacity |
| Operating system | Standard Ubuntu ARM image explicitly eligible for Always Free; no paid/Pro/Marketplace image |
| Boot volume | 50 GB; count it with all boot/data volumes against the 200 GB total free allowance |
| Extra storage | None initially; small source/replay objects use the private PostgreSQL object table on the persistent boot volume |
| Network | Review VCN/subnet/routing/IP costs; no NAT gateway, paid load balancer or extra premium networking |
| SSH | Public-key access only, restricted to the operator's current source IP; never all-address SSH |
| Website ports | Keep closed until the application is ready and release exposure is reviewed |
| Credentials | No current provider keys or private learning data in instance metadata/user-data |
| Billing | Actual console eligibility, account-wide remaining limits and zero expected charge must be checked before Create |

The specification is based on Oracle's public documentation rechecked on
31 October 2026. Its current Always Free A1 allowance is 1,500 OCPU-hours and
9,000 GB-hours per month (equivalent to 2 OCPUs / 12 GB). The smaller target above
is a starting configuration, not a measured performance guarantee. Account-wide
volumes must fit the documented 200 GB free block-volume allowance. The actual
account/console is authoritative for provisioning.
A shape name or an estimated zero alone is insufficient evidence of eligibility.
If free capacity is unavailable, stop and report the capacity error. Do not
upgrade the account, select a paid alternative or repeatedly create resources.

## Scope after account access

1. Inspect the real tenancy plan, home region, account limits and existing usage.
2. Prepare the exact eligible instance/network configuration and review cost.
3. Generate a project-specific SSH key in ignored private local storage. Keep the
   private key off cloud forms; only the public key is added. Review the exact
   access change before granting new remote access.
4. Provision the eligible empty infrastructure only after the creation settings
   are concrete. Verify the actual instance, shape, limits and storage.
5. Verify SSH host identity, OS updates, restricted network access and persistent
   storage. Do not bypass host-key/security warnings or overwrite a changed key.
6. Rehearse the standalone app/database/auth/files stack, migration and restore
   before moving current learning records or exposing the public app.

## Application readiness remains separate

Orbit owns its Node/Next backend and worker. Standard PostgreSQL, a self-hosted
authentication library and small private database objects are the target. There
is no Oracle Autonomous Database or other BaaS in this plan. The old local
Supabase writer is stopped; managed-service settings were privately archived.
Own account setup/recovery and the independent schema are implemented. Missing
recoverable source/replay bytes must still be accounted for; an empty Oracle
volume is not a migration. See the [current auth checkpoint](../../docs/owned-auth-checkpoint-2026-10-31.md).
Preserve owner IDs, the existing credential-encryption key, pairings and queued
captures. Keep original data and verified archives for rollback.

Independent backups must be recoverable outside the VM. Always Free instances can
be reclaimed when idle; free service has no uptime SLA. Do not manufacture load
or traffic to evade idle rules. Free infrastructure also does not remove Gemini
provider quotas or provide unlimited public capacity.

## Prepared host files

- `orbit.service`: one unprivileged systemd service starts the existing web/worker
  supervisor and restarts the pair on failure. No account, schema, restore or
  package-install action runs at service startup.
- `Caddyfile.template`: same-origin HTTPS proxy to the loopback-only Node port.
  The reserved example hostname must be replaced with the actual controlled
  hostname and its certificate checked before public access.
- [Host acceptance sequence](host-setup.md): installation, database TLS, private
  configuration, recovery and activation gates. These are operator templates,
  not applied host state. Do not upload private recovery data into instance
  metadata, public repositories or the source release archive.

The selected image must be ARM64-compatible. Install the locked dependencies and
build on the Linux host (or a verified matching Linux build runner); never ship
this Mac's `node_modules` or `.next` as a Linux release. Use a supported Node LTS
release satisfying the project's engine requirement; Node 24 LTS is the initial
candidate, with its exact patch selected and verified at installation time.

## Official sources

- https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm
- https://www.oracle.com/cloud/free/faq/
