import type {MigrationSnapshot} from './migration-snapshot.ts';

/** Verify key availability without exporting the key or retaining/returning plaintext. */
export async function verifyMigrationCredentials(snapshot:MigrationSnapshot,encodedKey:string|undefined) {
  const sealed=snapshot.root.metadata._credentials;
  if(sealed===undefined)return {sealedCredentials:0,decryptionVerified:true};
  if(!sealed||typeof sealed!=='object'||Array.isArray(sealed))throw new Error('Invalid sealed credential metadata.');
  const values=Object.entries(sealed).flatMap(([name,value])=>name==='GEMINI_API_KEY'?[]:[value]);if(!values.length)return {sealedCredentials:0,decryptionVerified:true};
  try {
    if(!encodedKey||!/^[A-Za-z0-9+/]{43}=$/.test(encodedKey))throw new Error('Missing key.');
    const raw=Buffer.from(encodedKey,'base64');if(raw.byteLength!==32)throw new Error('Invalid key.');
    const key=await crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['decrypt']);
    for(const value of values) {
      if(typeof value!=='string'||value.length>100000)throw new Error('Invalid ciphertext.');
      const parts=value.split('.');if(parts.length!==2||parts.some(part=>!/^[A-Za-z0-9+/]+={0,2}$/.test(part)))throw new Error('Invalid ciphertext.');
      const iv=Buffer.from(parts[0],'base64'),data=Buffer.from(parts[1],'base64');if(iv.byteLength!==12||data.byteLength<16)throw new Error('Invalid ciphertext.');
      const plaintext=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv},key,data));
      // No strings, logs, files, requests or result fields contain the decrypted value.
      plaintext.fill(0);
    }
    return {sealedCredentials:values.length,decryptionVerified:true};
  } catch {throw new Error('Archive credentials cannot be decrypted with the configured encryption key.');}
}
