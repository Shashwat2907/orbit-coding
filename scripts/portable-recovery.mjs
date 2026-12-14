import {createCipheriv,createDecipheriv,hkdfSync,randomBytes} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {constants} from 'node:fs';
import {open,mkdir,writeFile,lstat,readdir} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {z} from 'zod';
import {decryptOwnerRecovery} from '../lib/auth/owner-recovery.ts';
import {canonical,digest,evidenceDigest,referencedObjects,snapshotCounts,validateSnapshot,withoutSavedGemini} from '../lib/server/migration-snapshot.ts';
import {verifyMigrationCredentials} from '../lib/server/migration-credentials.ts';
import {readRecoveryBundle,readPrivateRecoveryFile} from './recovery-bundle.mjs';

const magic=Buffer.from('ORBIT-RECOVERY-1\n'),headerBytes=magic.length+32+12;
const maxPlain=50_000_000,maxArtifact=25_000_000,maxFiles=20000;
const filePath=/^(?:account\/owner-recovery\.enc\.json|learning\/(?:snapshot\.json|manifest\.json|recovery\.json|objects\/[a-f0-9]{64}))$/;
const fail=()=>{throw new Error('Portable recovery is invalid, changed or inaccessible. Existing files and accounts were not replaced.');};
const payloadSchema=z.object({format:z.literal('orbit-portable-recovery'),version:z.literal(1),owner:z.string().uuid(),createdAt:z.string().datetime(),
 files:z.array(z.object({path:z.string().max(100),sha256:z.string().regex(/^[a-f0-9]{64}$/),bytes:z.number().int().min(0).max(maxPlain),data:z.string().max(maxPlain)}).strict()).min(3).max(maxFiles)}).strict();
function key(secret,salt){const raw=Buffer.from(secret||'','base64');if(raw.length!==32||raw.toString('base64')!==secret)throw fail();return Buffer.from(hkdfSync('sha256',raw,salt,'orbit-portable-recovery-v1',32));}
function aad(header,owner){if(!z.string().uuid().safeParse(owner).success)throw fail();return Buffer.concat([header,Buffer.from(owner)]);}
function seal(payload,owner,secret){
 const plain=Buffer.from(JSON.stringify(payload));if(plain.length>maxPlain)throw fail();
 const compressed=gzipSync(plain),salt=randomBytes(32),iv=randomBytes(12),header=Buffer.concat([magic,salt,iv]);
 const cipher=createCipheriv('aes-256-gcm',key(secret,salt),iv);cipher.setAAD(aad(header,owner));
 const result=Buffer.concat([header,cipher.update(compressed),cipher.final(),cipher.getAuthTag()]);
 if(result.length>maxArtifact)throw fail();return result;
}
function unseal(bytes,owner,secret){
 if(bytes.length>maxArtifact||bytes.length<=headerBytes+16||!bytes.subarray(0,magic.length).equals(magic))throw fail();
 const header=bytes.subarray(0,headerBytes),salt=header.subarray(magic.length,magic.length+32),iv=header.subarray(magic.length+32);
 const decipher=createDecipheriv('aes-256-gcm',key(secret,salt),iv);decipher.setAAD(aad(header,owner));decipher.setAuthTag(bytes.subarray(-16));
 const compressed=Buffer.concat([decipher.update(bytes.subarray(headerBytes,-16)),decipher.final()]);
 return JSON.parse(gunzipSync(compressed,{maxOutputLength:maxPlain}).toString('utf8'));
}
async function validatePayload(input,owner,secret){
 const payload=payloadSchema.parse(input);if(payload.owner!==owner)throw fail();
 const files=new Map();let size=0;
 for(const row of payload.files){
  if(!filePath.test(row.path)||files.has(row.path))throw fail();
  const bytes=Buffer.from(row.data,'base64');size+=bytes.length;
  if(size>36_000_000||bytes.toString('base64')!==row.data||bytes.length!==row.bytes||digest(bytes)!==row.sha256)throw fail();
  files.set(row.path,bytes);
 }
 const account=files.get('account/owner-recovery.enc.json'),raw=files.get('learning/snapshot.json');
 if(!account||!raw||account.length>75000)throw fail();
 decryptOwnerRecovery(account.toString('utf8'),owner,secret);
 const snapshot=validateSnapshot(JSON.parse(raw.toString('utf8')));if(snapshot.owner!==owner)throw fail();
 const partial=files.has('learning/recovery.json');
 if(partial===files.has('learning/manifest.json'))throw fail();
 const manifest=JSON.parse(files.get(partial?'learning/recovery.json':'learning/manifest.json').toString('utf8'));
 if(manifest.version!==1||manifest.snapshotSha256!==digest(raw)||manifest.sourceDigest!==evidenceDigest(snapshot)
  ||manifest.format!==(partial?'orbit-recovery-bundle':'orbit-private-archive')||!Array.isArray(manifest.objects))throw fail();
 if(partial&&manifest.owner!==owner||!partial&&(manifest.readyForCutover!==false||manifest.writersPaused!==false||manifest.ownerMappingVerified!==false||manifest.sourceStableDuringRead!==true))throw fail();
 const refs=referencedObjects(snapshot),unavailable=partial?manifest.missingKeys:[],seen=new Set(),objects=new Set();
 if(!Array.isArray(unavailable)||new Set(unavailable).size!==unavailable.length||unavailable.some(k=>!refs.has(k))
  ||manifest.objects.length+unavailable.length!==refs.size||partial&&manifest.complete!==(unavailable.length===0))throw fail();
 for(const row of manifest.objects){
  if(!row||!refs.has(row.sourceKey)||seen.has(row.sourceKey)||unavailable.includes(row.sourceKey)||!/^[a-f0-9]{64}$/.test(row.sha256)
   ||!Number.isSafeInteger(row.bytes)||row.bytes<0||row.bytes>5_000_000||refs.get(row.sourceKey)&&refs.get(row.sourceKey)!==row.sha256
   ||row.contentType!==(row.sourceKey.startsWith(owner+'/replay/')?'application/json':'text/plain'))throw fail();
  const path='learning/objects/'+row.sha256,bytes=files.get(path);if(!bytes||bytes.length!==row.bytes||digest(bytes)!==row.sha256)throw fail();
  seen.add(row.sourceKey);objects.add(path);
 }
 if(files.size!==objects.size+3)throw fail();
 await verifyMigrationCredentials(snapshot,secret);
 return {files,coverage:{records:snapshotCounts(snapshot).records,availableFiles:manifest.objects.length,missingFiles:unavailable.length},snapshotCreatedAt:snapshot.root.updatedAt};
}
function sanitizeLearningFiles(files){
 const snapshot=withoutSavedGemini(validateSnapshot(JSON.parse(files.get('learning/snapshot.json').toString('utf8'))));
 const snapshotBytes=Buffer.from(canonical(snapshot)+'\n');
 const manifestPath=files.has('learning/recovery.json')?'learning/recovery.json':'learning/manifest.json';
 const manifest=JSON.parse(files.get(manifestPath).toString('utf8'));
 files.set('learning/snapshot.json',snapshotBytes);
 files.set(manifestPath,Buffer.from(canonical({...manifest,snapshotSha256:digest(snapshotBytes),sourceDigest:evidenceDigest(snapshot)})+'\n'));
 return files;
}
async function readArtifact(path){
 const file=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW);
 try{const stat=await file.stat();if(!stat.isFile()||stat.size>maxArtifact)throw fail();const bytes=await file.readFile();if(bytes.length>maxArtifact)throw fail();return bytes;}
 finally{await file.close();}
}
export async function packPortableRecovery({accountFile,learningDirectory,output,owner,credentialKey}){
 try{
  const archive=await readRecoveryBundle(learningDirectory);if(archive.snapshot.owner!==owner)throw fail();
  const files=[];
  const add=(path,bytes)=>files.push({path,bytes:bytes.length,sha256:digest(bytes),data:bytes.toString('base64')});
  add('account/owner-recovery.enc.json',await readPrivateRecoveryFile(accountFile,75000));
  const names=await readdir(learningDirectory),manifest=names.includes('manifest.json')?'manifest.json':'recovery.json';
  add('learning/snapshot.json',await readPrivateRecoveryFile(join(learningDirectory,'snapshot.json'),maxPlain));
  add('learning/'+manifest,await readPrivateRecoveryFile(join(learningDirectory,manifest),15_000_000));
  const copied=new Set();for(const row of archive.manifest.objects){if(copied.has(row.sha256))continue;copied.add(row.sha256);add('learning/objects/'+row.sha256,Buffer.from(await archive.readObject(row.sourceKey)));}
  const payload={format:'orbit-portable-recovery',version:1,owner,createdAt:new Date().toISOString(),files};
  const checked=await validatePayload(payload,owner,credentialKey);
  payload.files=Array.from(sanitizeLearningFiles(checked.files),([path,bytes])=>({path,bytes:bytes.length,sha256:digest(bytes),data:bytes.toString('base64')}));
  const bytes=seal(payload,owner,credentialKey);
  await validatePayload(unseal(bytes,owner,credentialKey),owner,credentialKey);
  const path=resolve(output);if(!path.endsWith('.orbit-backup'))throw fail();
  const parent=await lstat(dirname(path));if(!parent.isDirectory()||parent.isSymbolicLink())throw fail();
  await writeFile(path,bytes,{flag:'wx',mode:0o600});
  const written=await readArtifact(path);if(!written.equals(bytes))throw fail();
  const receipt={createdAt:payload.createdAt,encryptedBytes:bytes.length,sha256:digest(bytes),...checked.coverage,
   snapshotUpdatedAt:checked.snapshotCreatedAt,packageRoundTripVerified:true,serverKeyIncluded:false,offMachineCopyVerified:false};
  await writeFile(path+'.receipt.json',JSON.stringify(receipt,null,2)+'\n',{flag:'wx',mode:0o600});return receipt;
 }catch{throw fail();}
}
/** Authenticate and validate ALL entries before creating any output directory. */
export async function unpackPortableRecovery({file,directory,owner,credentialKey}){
 try{
  const bytes=await readArtifact(file),checked=await validatePayload(unseal(bytes,owner,credentialKey),owner,credentialKey),root=resolve(directory);
  await mkdir(root,{mode:0o700});
  await mkdir(join(root,'account'),{mode:0o700});await mkdir(join(root,'learning'),{mode:0o700});await mkdir(join(root,'learning','objects'),{mode:0o700});
  for(const [path,value]of sanitizeLearningFiles(checked.files))await writeFile(join(root,path),value,{flag:'wx',mode:0o600});
  await readRecoveryBundle(join(root,'learning'));
  const receipt={encryptedSha256:digest(bytes),...checked.coverage,privateFilesVerified:true,originalKeyRequired:true,productionRestorePerformed:false};
  await writeFile(join(root,'unpack-receipt.json'),JSON.stringify(receipt,null,2)+'\n',{flag:'wx',mode:0o600});return receipt;
 }catch{throw fail();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{
  const [mode,...args]=process.argv.slice(2),owner=process.env.ORBIT_ALLOWED_USER_IDS,credentialKey=process.env.CREDENTIAL_KEY;
  if(!owner||!credentialKey)throw fail();
  globalThis.fetch=async()=>{throw new Error('External HTTP is disabled for portable recovery.');};
  let result;
  if(mode==='pack'&&args.length===3)result=await packPortableRecovery({accountFile:args[0],learningDirectory:args[1],output:args[2],owner,credentialKey});
  else if(mode==='unpack'&&args.length===2)result=await unpackPortableRecovery({file:args[0],directory:args[1],owner,credentialKey});
  else throw fail();console.log(JSON.stringify(result));
 }catch{console.error('Portable recovery did not complete. Check the matching private archives, original key and new output path. Existing files/accounts are unchanged; private contents are not printed.');process.exitCode=1;}
}
