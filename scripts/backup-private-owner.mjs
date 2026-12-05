import {Pool} from 'pg';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {authDatabaseConfiguration,verifyAuthDatabaseRole} from '../lib/auth/self-hosted-node.ts';
import {privateOwnerConfiguration} from '../lib/auth/private-owner.ts';
import {readOwnerRecovery,encryptOwnerRecovery,decryptOwnerRecovery} from '../lib/auth/owner-recovery.ts';

// Operator-only read. No passwords on the command line, account changes or HTTP.
let pool,client;
try{
 const [directory,...extra]=process.argv.slice(2);
 if(!directory||extra.length)throw new Error();
 const owner=privateOwnerConfiguration(process.env),secret=process.env.CREDENTIAL_KEY;
 if(!secret)throw new Error();
 pool=new Pool(authDatabaseConfiguration(process.env));pool.on('error',()=>{});
 client=await pool.connect();await verifyAuthDatabaseRole(client);
 const original=await readOwnerRecovery(client,owner);
 client.release();client=null;
 const encrypted=encryptOwnerRecovery(original,owner,secret);
 if(JSON.stringify(decryptOwnerRecovery(encrypted,owner,secret))!==JSON.stringify(original))throw new Error();
 const root=resolve(directory);await mkdir(root,{mode:0o700});
 const file=join(root,'owner-recovery.enc.json');await writeFile(file,encrypted,{flag:'wx',mode:0o600});
 if(JSON.stringify(decryptOwnerRecovery(await readFile(file,'utf8'),owner,secret))!==JSON.stringify(original))throw new Error();
 const receipt={format:'orbit-owner-recovery-receipt',version:1,createdAt:new Date().toISOString(),
  sha256:createHash('sha256').update(encrypted).digest('hex'),encryptedBytes:Buffer.byteLength(encrypted),
  accountAndPasswordHashIncluded:true,serverKeyIncluded:false,plaintextWritten:false,
  activeSessionsIncluded:false,resetTokensIncluded:false,sourceReadOnly:true,
  originalCredentialKeyRequired:true,learningBackupRequired:true,offMachineCopyVerified:false};
 await writeFile(join(root,'receipt.json'),JSON.stringify(receipt,null,2)+'\n',{flag:'wx',mode:0o600});
 console.log(JSON.stringify({encryptedAccountBackupWritten:true,roundTripVerified:true,encryptedBytes:receipt.encryptedBytes,
  existingAccountChanged:false,sessionsExported:0,resetTokensExported:0,serverKeysExported:0}));
}catch{
 console.error('Encrypted account backup did not complete. Check the existing private configuration, restricted auth role and a new private output directory. No existing account was changed; do not share credentials or partial files in chat.');process.exitCode=1;
}finally{client?.release();await pool?.end();}
