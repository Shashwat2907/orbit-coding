import {createHash} from 'node:crypto';
import {mkdir,readFile,readdir,lstat,copyFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {resolve,join,relative,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';

// Deliberately independent of Git's index: the tested project includes new files.
const directories=['app','components','hooks','lib','db','types','shared','worker','extension','scripts','tests','vendor','build','drizzle','supabase/migrations','infra/oracle'];
const files=['package.json','package-lock.json','.npmrc','.gitignore','.vercelignore','.env.example','personal.env.example','next.config.ts','tsconfig.json','postcss.config.mjs','eslint.config.mjs','proxy.ts','cloudflare-env.d.ts','components.json','vite.config.ts','drizzle.config.ts','render.yaml','vercel.json','README.md','data/company-catalog.json','data/company-catalog.LICENSE','.github/workflows/orbit-background.yml','PRODUCT.md','docs/DESIGN.md','docs/workspace-redesign-checkpoint-2026-11-08.md','docs/workspace-redesign-checkpoint-2026-11-09.md','docs/workspace-page-purpose-2026-11-09.md','docs/product-map.md','docs/tracker-journal-reliability-checkpoint-2026-11-08.md','docs/core-workflow-contract-2026-11-07.md','docs/core-task-workflow-checkpoint-2026-11-07.md','docs/ui-reference-direction-2026-11-07.md','docs/availability-preferences-checkpoint-2026-11-07.md','docs/connection-forms-checkpoint-2026-11-07.md','docs/profile-activity-checkpoint-2026-11-07.md','docs/chat-history-checkpoint-2026-11-07.md','docs/extension-audio-streaming-checkpoint-2026-11-07.md','docs/orby-audio-streaming-checkpoint-2026-11-07.md','docs/orby-streaming-checkpoint-2026-11-07.md','docs/review-flow-checkpoint-2026-11-06.md','docs/roadmap-layout-checkpoint-2026-11-06.md','docs/dashboard-layout-checkpoint-2026-11-06.md','docs/tracker-journal-layout-checkpoint-2026-11-06.md','docs/saved-chat-drafts-checkpoint-2026-11-06.md','docs/journal-notes-checkpoint-2026-11-05.md','docs/tracker-controls-checkpoint-2026-11-05.md','docs/revision-rescheduling-checkpoint-2026-11-04.md','docs/task-completion-checkpoint-2026-11-04.md','docs/orby-latency-checkpoint-2026-11-04.md','docs/safari-revocation-repair-2026-11-04.md','docs/safari-pairing-repair-2026-11-04.md','docs/capture-latency-checkpoint-2026-11-04.md','docs/safari-mac-install.md','docs/safari-checkpoint-2026-11-04.md','docs/next-steps-2026-11-04.md','docs/portable-recovery-checkpoint-2026-11-04.md','docs/account-recovery-checkpoint-2026-11-03.md','docs/recovery-checkpoint-2026-11-03.md','docs/hosted-processing-checkpoint-2026-11-02.md','docs/vercel-private-checkpoint-2026-11-01.md','docs/usage-budget-checkpoint-2026-11-01.md','docs/private-deployment-checklist.md','docs/sheets-retirement-2026-11-01.md','docs/slc-backup-checkpoint-2026-11-01.md','docs/active-transfer-checkpoint-2026-11-01.md','docs/release-candidate.md','docs/free-launch-choice.md','docs/landing-onboarding-checkpoint.md','docs/public-motion-checkpoint.md','docs/self-hosted-storage-checkpoint.md','docs/self-hosted-auth-checkpoint.md','docs/self-hosted-recovery-checkpoint.md','docs/self-hosted-public-auth-checkpoint.md','docs/personal-use-plan.md','docs/personal-online-architecture.md','docs/personal-release-checkpoint-2026-10-31.md','docs/owned-auth-checkpoint-2026-10-31.md','docs/dependency-security-checkpoint-2026-10-31.md'];
const omitted=new Set(['assets','guide-assets','math','licenses']);
export function releasePathAllowed(name){
 const parts=name.split('/');
 if(parts.some(part=>part==='owner-recovery.enc.json'||/\.orbit-backup(?:\.receipt\.json)?$/.test(part)))return false;
 if(parts.some(part=>part.startsWith('.')&&part!=='.github'&&part!=='.npmrc'&&part!=='.gitignore'&&part!=='.vercelignore'&&part!=='.env.example'))return false;
 if(parts.some(part=>/^(?:node_modules|work|local-data|outputs|seed\.json)$/.test(part)||/\.(?:pem|cer|key|log|zip|tsbuildinfo)$/i.test(part)))return false;
 if(parts[0]==='extension'&&omitted.has(parts[1]))return false;
 return true;
}
export async function stageRelease(source,destination,{secretValues=[]}={}){
 const inventory=[];
 async function copy(name){
  if(!releasePathAllowed(name))return;
  const input=join(source,name),stat=await lstat(input);
  if(stat.isSymbolicLink())throw new Error(`Release refuses a symbolic link: ${name}`);
  if(stat.isDirectory()){
   await mkdir(join(destination,name),{recursive:true});
   for(const entry of (await readdir(input)).sort())await copy(name+'/'+entry);
   return;
  }
  if(!stat.isFile())throw new Error(`Release refuses a special file: ${name}`);
  const bytes=await readFile(input);
  for(const value of secretValues)if(value.length>=16&&bytes.includes(Buffer.from(value)))throw new Error(`Private configuration found in release source: ${name}`);
  const output=join(destination,name);await mkdir(dirname(output),{recursive:true});await copyFile(input,output);
  inventory.push({path:name,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
 }
 for(const directory of directories)await copy(directory);
 for(const file of files)await copy(file);
 // Public application assets only; extension ZIP is regenerated for its host.
 for(const file of ['favicon.svg','icon-192.png','icon-512.png','manifest.webmanifest','sw.js','fonts/Manrope-Variable.ttf','fonts/Manrope-OFL.txt','fonts/Fraunces-Variable.ttf','fonts/Fraunces-OFL.txt'])await copy('public/'+file);
 await copy('public/extension-updates');
 inventory.sort((a,b)=>a.path.localeCompare(b.path));
 await writeFile(join(destination,'release-manifest.json'),JSON.stringify({format:1,files:inventory},null,2)+'\n');
 return inventory;
}
async function main(){
 const source=process.cwd(),output=resolve('work/release');await mkdir(output,{recursive:true});
 const temporary=await mkdtemp(join(output,'.staging-'));
 try{
  const secretValues=[];
  // Compare source against local secrets without putting their values in output.
  for(const name of ['.env.local','.env.personal.local','.dev.vars']){
   let contents;try{contents=await readFile(join(source,name),'utf8');}catch(error){if(error.code==='ENOENT')continue;throw error;}
   for(const line of contents.split(/\r?\n/)){
    const match=line.match(/^\s*(?:export\s+)?([A-Z_]+)\s*=\s*(.*)\s*$/);
    if(match&&/(?:SECRET|TOKEN|PASSWORD|DATABASE_URL|CREDENTIAL_KEY|API_KEY)$/.test(match[1])&&!match[1].startsWith('NEXT_PUBLIC_'))secretValues.push(match[2].trim().replace(/^(['"])(.*)\1$/,'$2'));
   }
  }
  const inventory=await stageRelease(source,temporary,{secretValues});
  const archive=join(output,'orbit-source.tar.gz');
  execFileSync('tar',['-czf',archive,'-C',temporary,'.'],{stdio:'pipe'});
  const sha256=createHash('sha256').update(await readFile(archive)).digest('hex');
  await writeFile(join(output,'orbit-source.sha256'),sha256+'  orbit-source.tar.gz\n');
  await copyFile(join(temporary,'release-manifest.json'),join(output,'release-manifest.json'));
  console.log(`Prepared ${inventory.length} source files at ${relative(source,archive)}. No private configuration or generated bundles included.`);
 }finally{await rm(temporary,{recursive:true,force:true});}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
