import {PGlite} from '@electric-sql/pglite';
import {drizzle} from 'drizzle-orm/pglite';
import {drizzleAdapter} from 'better-auth/adapters/drizzle';
import {hashPassword} from 'better-auth/crypto';
import {readFile,writeFile,mkdir,realpath} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {selfHostedBootstrapSql} from '../lib/server/self-hosted-bootstrap.ts';
import {createSelfHostedAuth,selfHostedUserAllowed} from '../lib/auth/self-hosted-core.ts';
import {selfHostedAuthSchema} from '../lib/auth/self-hosted-schema.ts';
import {FilesystemPrivateObjects} from '../lib/server/filesystem-private-objects.ts';
import {PgTransactionalSql} from '../lib/server/postgres-connection.ts';
import {inspectSelfHostedStorage} from '../lib/server/postgres-readiness.ts';
import {importMigrationArchive,verifyMigrationArchive,readPostgresSnapshot} from '../lib/server/postgres-migration.ts';
import {verifyMigrationCredentials} from '../lib/server/migration-credentials.ts';
import {createMigrationArchive,readMigrationArchive} from './migration-archive.mjs';

/** Local/disposable only. No hosted DB, real login, network call or source write.
 * The original owner UUID is kept, but the Auth account/password is synthetic.
 * The result must never be interpreted as verification of a real user's identity. */
export async function rehearseSelfHostedRestore({archive,directory,credentialKey}) {
 const owner=archive.snapshot.owner;
 if(archive.snapshot.backend!=='postgres'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(owner))throw new Error('This rehearsal requires an existing native account UUID.');
 // Validate the original encryption key BEFORE copying data into any target.
 const credentials=await verifyMigrationCredentials(archive.snapshot,credentialKey);
 const root=resolve(directory);
 new FilesystemPrivateObjects(root); // rejects public/static destinations
 if(await realpath(dirname(root))!==dirname(root))throw new Error('Use a canonical private output path without symlink parents.');
 await mkdir(root,{mode:0o700}); // never reuse or overwrite an existing target
 await mkdir(join(root,'database'),{mode:0o700});
 const files=new FilesystemPrivateObjects(join(root,'files'));await files.verifyConfiguration();
 const authSql=await readFile(new URL('../lib/server/self-hosted-auth.sql',import.meta.url),'utf8');
 const workspaceSql=await readFile(new URL('../lib/server/postgres-workspace.sql',import.meta.url),'utf8');
 let db=new PGlite(join(root,'database'));
 const fixtureEnv={ORBIT_APP_ORIGIN:'http://localhost:5197',ORBIT_AUTH_SECRET:'disposable-restore-fixture-secret-with-32-characters',ORBIT_ALLOWED_USER_IDS:owner};
 const password='Disposable restore fixture password!';
 const auth=()=>createSelfHostedAuth(fixtureEnv,drizzleAdapter(drizzle(db,{schema:selfHostedAuthSchema}),{provider:'pg',schema:selfHostedAuthSchema,transaction:true}));
 // Exercise the real runtime role guard, including on a plain Postgres catalog
 // which has no Supabase/browser roles. This transport never opens a socket.
 const sql=()=>new PgTransactionalSql({connect:async()=>({query:(text,parameters)=>db.query(text,parameters),release(){}}),end:async()=>{}});
 try {
  await db.exec(selfHostedBootstrapSql(authSql,workspaceSql));
  await db.query('insert into orbit_auth.users(id,name,email,email_verified,created_at,updated_at) values($1,$2,$3,true,now(),now())',[owner,'Disposable restore identity','restore@fixture.invalid']);
  await db.query("insert into orbit_auth.accounts(account_id,provider_id,user_id,password,created_at,updated_at) values($1,'credential',$2,$3,now(),now())",[owner,owner,await hashPassword(password)]);
  await db.exec('set role orbit_app');
  const permissions=await inspectSelfHostedStorage(sql());
  const result=await importMigrationArchive({db:sql(),objects:files,archive,targetOwner:owner});
  await db.exec('reset role;set role orbit_auth_app');
  const login=await auth().handler(new Request(fixtureEnv.ORBIT_APP_ORIGIN+'/api/auth/sign-in/email',{
   method:'POST',headers:{origin:fixtureEnv.ORBIT_APP_ORIGIN,'content-type':'application/json','x-orbit-auth-client':'127.0.0.1'},body:JSON.stringify({email:'restore@fixture.invalid',password})}));
  assert.equal(login.status,200,'Disposable sign-in failed.');
  const cookie=login.headers.getSetCookie().map(value=>value.split(';')[0]).join('; ');
  assert(cookie.includes('orbit-auth.session_token='),'Disposable session cookie missing.');
  await db.close();db=new PGlite(join(root,'database'));
  await db.exec('set role orbit_auth_app');
  const session=await auth().api.getSession({headers:new Headers({cookie})});
  assert.equal(session?.user.id,owner);assert(selfHostedUserAllowed(session.user,fixtureEnv));
  await db.exec('reset role;set role orbit_app');
  const restartedFiles=new FilesystemPrivateObjects(join(root,'files'));
  await verifyMigrationArchive({db:sql(),objects:restartedFiles,archive,targetOwner:owner});
  const recovered=await createMigrationArchive({directory:join(root,'recovered-archive'),
   readSnapshot:()=>readPostgresSnapshot(sql(),owner),readObject:key=>restartedFiles.get(owner,key)});
  const output={format:'orbit-self-hosted-recovery-rehearsal',version:1,createdAt:new Date().toISOString(),
   sourceArchiveSha256:archive.archiveSha256,sourceArchiveCreatedAt:archive.manifest.createdAt,
   ...result,...credentials,permissions,ownerIdPreserved:true,databaseRestartVerified:true,filesystemRestartVerified:true,
   syntheticAuthSessionOnRestartVerified:true,recoveredArchiveSha256:recovered.archiveSha256,
   realIdentityVerified:false,currentLiveSourceVerified:false,readyForCutover:false,writerActivated:false,
   limitation:'Restores this archive into disposable PGlite/files only. Synthetic authentication; not a real account, current-source backup, production PostgreSQL/TLS or complete auth-system backup.'};
  await writeFile(join(root,'receipt.json'),JSON.stringify(output,null,2)+'\n',{flag:'wx',mode:0o600});
  return output;
 }finally{await db.close();}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 let stage='archive';
 try{
  const [archivePath,directory,...extra]=process.argv.slice(2);if(!archivePath||!directory||extra.length)throw new Error('Archive and new private output directory required.');
  globalThis.fetch=async()=>{throw new Error('Network is disabled during the standalone rehearsal.');};
  const archive=await readMigrationArchive(archivePath);stage='recovery-rehearsal';
  const result=await rehearseSelfHostedRestore({archive,directory,credentialKey:process.env.CREDENTIAL_KEY});
  console.log(JSON.stringify({records:result.records,replayEvents:result.replayEvents,objects:result.objects,
   sourceArchiveCreatedAt:result.sourceArchiveCreatedAt,ownerIdPreserved:true,byteVerification:true,restartVerified:true,
   realIdentityVerified:false,currentLiveSourceVerified:false,readyForCutover:false}));
 }catch{console.error(JSON.stringify({selfHostedRehearsalFailed:true,stage,writerActivated:false,instruction:'Keep the source and any partial local rehearsal intact. Check the archive, original encryption key and a new private output directory.'}));process.exitCode=1;}
}
