import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {releasePathAllowed,stageRelease} from '../scripts/package-release.mjs';

test('release omits private state and generated extension files even inside allowed roots',()=>{
 for(const path of ['.env.local','.env.personal.local','lib/.env.production','scripts/key.pem','data/seed.json','work/progress.json','extension/assets/guide.js','extension/math/fonts/a.woff','public/orbit-extension.zip','lib/token.key','scripts/.cache/session.json','public/extension-updates/private.orbit-backup','public/private.orbit-backup.receipt.json','lib/owner-recovery.enc.json'])assert.equal(releasePathAllowed(path),false,path);
 for(const path of ['.env.example','.github/workflows/orbit-background.yml','lib/server/runtime-node.ts','extension/guide.js'])assert.equal(releasePathAllowed(path),true,path);
});
test('release preserves current app, worker, extension and tests with verifiable hashes',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'orbit-release-test-'));
 try{
  const files=await stageRelease(fileURLToPath(new URL('..',import.meta.url)),directory);
  for(const path of ['docs/product-map.md','docs/usage-budget-checkpoint-2026-11-01.md','docs/private-deployment-checklist.md','lib/server/postgres-transfer-usage.sql','lib/server/transfer-meter.ts','app/api/usage/route.ts','docs/dependency-security-checkpoint-2026-10-31.md','infra/oracle/README.md','infra/oracle/host-setup.md','infra/oracle/orbit.service','infra/oracle/Caddyfile.template'])assert(files.some(file=>file.path===path),path);
  for(const path of ['app/signin/page.tsx','worker/main.ts','extension/guide.js','scripts/build-worker.mjs','tests/sync-deadline.test.ts','data/company-catalog.json','public/fonts/Manrope-Variable.ttf','public/fonts/Manrope-OFL.txt','supabase/migrations/20261016172656_independent_runtime.sql','lib/server/self-hosted-auth.sql','lib/server/self-hosted-bootstrap.ts','scripts/rehearse-self-hosted-restore.mjs','docs/self-hosted-auth-checkpoint.md','docs/self-hosted-recovery-checkpoint.md','worker/auth-mail.ts','docs/self-hosted-public-auth-checkpoint.md','personal.env.example','scripts/personal-runtime.mjs','docs/personal-use-plan.md','docs/personal-online-architecture.md','docs/personal-release-checkpoint-2026-10-31.md','lib/server/postgres-private-objects.sql','lib/server/owner-login-migration.ts','docs/owned-auth-checkpoint-2026-10-31.md','scripts/private-owner.mjs','lib/auth/private-owner.ts'])assert(files.some(file=>file.path===path),path);
  assert(!files.some(file=>/seed\.json|\.env\.local|\.dev\.vars|20261031044203_personal_password_login|prepare-owner-login-config/.test(file.path)));
  for(const file of files){const bytes=await readFile(join(directory,file.path));assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256);}
  const manifest=JSON.parse(await readFile(join(directory,'release-manifest.json'),'utf8'));assert.deepEqual(manifest.files,files);
 }finally{await rm(directory,{recursive:true,force:true});}
});
test('release refuses a secret accidentally embedded in otherwise allowed source',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'orbit-release-secret-'));
 try{
  const source=fileURLToPath(new URL('..',import.meta.url));
  const contents=await readFile(join(source,'app/signin/page.tsx'),'utf8');
  await assert.rejects(stageRelease(source,directory,{secretValues:[contents.slice(0,80)]}),/Private configuration found/);
 }finally{await rm(directory,{recursive:true,force:true});}
});
test('release refuses links that could escape the reviewed source tree',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'orbit-release-link-'));
 try{
  const source=join(directory,'source');await mkdir(source);await symlink(tmpdir(),join(source,'app'));
  await assert.rejects(stageRelease(source,join(directory,'output')),/symbolic link/);
 }finally{await rm(directory,{recursive:true,force:true});}
});
