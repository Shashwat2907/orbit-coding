import {referencedObjects,validateSnapshot,type MigrationSnapshot} from './migration-snapshot.ts';
import type {ObjectTransfer} from './private-objects.ts';

type VerifiedArchive = {archiveSha256:string; snapshot:{owner:string}; manifest:{objects:ObjectTransfer[]}};
/** Call only with readMigrationArchive results: bytes must already be verified.
 * A key match alone cannot establish the bytes of the current source object. */
export function recoveryInventory(input:MigrationSnapshot,archives:VerifiedArchive[]) {
  const source=validateSnapshot(input),candidates=new Map<string,{sha256:string;bytes:number;archiveSha256:string}[]>();
  for(const archive of archives){
    if(archive.snapshot.owner!==source.owner)throw new Error('Recovery archive belongs to another account.');
    for(const row of archive.manifest.objects){
      const entries=candidates.get(row.sourceKey)||[];
      if(!entries.some(item=>item.sha256===row.sha256))entries.push({sha256:row.sha256,bytes:row.bytes,archiveSha256:archive.archiveSha256});
      candidates.set(row.sourceKey,entries);
    }
  }
  const objects=[...referencedObjects(source)].map(([key,expectedSha256])=>{
    const available=candidates.get(key)||[],matching=expectedSha256?available.find(item=>item.sha256===expectedSha256):undefined;
    const status=!available.length?'missing-from-archives':matching?'verified-from-archive':expectedSha256?'hash-mismatch':'current-hash-unknown';
    return {key,expectedSha256,status,available};
  });
  const count=(status:string)=>objects.filter(item=>item.status===status).length;
  return {format:'orbit-recovery-inventory',version:1,referenced:objects.length,
    verifiedFromArchive:count('verified-from-archive'),missingFromArchives:count('missing-from-archives'),
    hashMismatches:count('hash-mismatch'),currentHashUnknown:count('current-hash-unknown'),
    allReferencedBytesRecovered:objects.every(item=>item.status==='verified-from-archive'),
    currentSourceBytesRead:false,readyForCutover:false,objects};
}
