import {PGlite} from '@electric-sql/pglite';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {decryptOwnerRecovery,restoreOwnerRecovery,readOwnerRecovery} from '../lib/auth/owner-recovery.ts';
import {selfHostedBootstrapSql} from '../lib/server/self-hosted-bootstrap.ts';
import {importRecoveryBundle,verifyRecoveryBundle} from '../lib/server/postgres-migration.ts';
import {PostgresPrivateObjects} from '../lib/server/postgres-private-objects.ts';
import {verifyMigrationCredentials} from '../lib/server/migration-credentials.ts';
import {readRecoveryBundle,readPrivateRecoveryFile} from './recovery-bundle.mjs';

/** Only an empty NEW local database. No live connection or destination URL. */
export async function rehearseOwnerRecovery({accountFile,learningDirectory,directory,owner,credentialKey}){
 const archive=await readRecoveryBundle(learningDirectory);
 if(archive.snapshot.owner!==owner)throw new Error('The account and learning archive identities differ.');
 const account=decryptOwnerRecovery((await readPrivateRecoveryFile(accountFile,75000)).toString('utf8'),owner,credentialKey);
 const credentials=await verifyMigrationCredentials(archive.snapshot,credentialKey);
 const root=resolve(directory);await mkdir(root,{mode:0o700});let db;
 try{
  const path=join(root,'database');db=new PGlite(path);
  const [auth,workspace,objects]=await Promise.all(['self-hosted-auth.sql','postgres-workspace.sql','postgres-private-objects.sql'].map(name=>readFile(new URL('../lib/server/'+name,import.meta.url),'utf8')));
  await db.exec(selfHostedBootstrapSql(auth,workspace,objects));
  await db.exec(await readFile(new URL('../lib/server/postgres-transfer-usage.sql',import.meta.url),'utf8'));
  await db.exec('SET ROLE orbit_auth_app');await restoreOwnerRecovery(db,account,owner);
  await db.exec('RESET ROLE;SET ROLE orbit_app');
  const result=await importRecoveryBundle({db,objects:new PostgresPrivateObjects(db),archive,targetOwner:owner,unavailable:archive.unavailable});
  await db.close();db=new PGlite(path);await db.exec('SET ROLE orbit_auth_app');
  const restored=await readOwnerRecovery(db,owner);
  if(JSON.stringify(restored.user)!==JSON.stringify(account.user)||JSON.stringify(restored.account)!==JSON.stringify(account.account))throw new Error('Restored account differs.');
  if((await db.query('SELECT id FROM orbit_auth.sessions')).rows.length||(await db.query('SELECT id FROM orbit_auth.verifications')).rows.length)throw new Error('Unexpected restored session or reset token.');
  await db.exec('RESET ROLE;SET ROLE orbit_app');
  await verifyRecoveryBundle({db,objects:new PostgresPrivateObjects(db),archive,targetOwner:owner,unavailable:archive.unavailable});
  const receipt={checkedAt:new Date().toISOString(),records:result.records,availableFiles:result.objects,missingFiles:result.unavailableObjects,
   accountIdentityAndPasswordHashMatched:true,accountAndLearningOwnerMatched:true,databaseRestartVerified:true,
   sealedCredentialDecryptionVerified:credentials.decryptionVerified,sourceAccountChanged:false,websiteSessionsRestored:0,resetTokensRestored:0,
   actualOwnerPasswordLoginTested:false,completeObjectRecovery:result.completeObjectRecovery,productionRestorePerformed:false,
   usageLedgerIncluded:false,usageReconciliationRequired:true,offMachineCopyVerified:false};
  await writeFile(join(root,'receipt.json'),JSON.stringify(receipt,null,2)+'\n',{flag:'wx',mode:0o600});return receipt;
 }finally{await db?.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{
  const [accountFile,learningDirectory,directory,...extra]=process.argv.slice(2);
  const owner=process.env.ORBIT_ALLOWED_USER_IDS,credentialKey=process.env.CREDENTIAL_KEY;
  if(!accountFile||!learningDirectory||!directory||extra.length||!owner||!credentialKey)throw new Error();
  globalThis.fetch=async()=>{throw new Error('External HTTP is disabled in the offline recovery rehearsal.');};
  console.log(JSON.stringify(await rehearseOwnerRecovery({accountFile,learningDirectory,directory,owner,credentialKey})));
 }catch{console.error('Offline account recovery did not complete. Existing accounts and backups are unchanged. Check matching private archives, the original key and a new output directory; never share private file contents in chat.');process.exitCode=1;}
}
