import {endpoint,owner,json,version,HttpError} from '@/lib/server/http';
import {load,save} from '@/lib/server/store';
import {restoreBackup} from '@/lib/server/backup';
import {publicState} from '@/lib/server/credentials';
import {BackupTransportError,readBackupTransfer} from '@/lib/domain/backup-transport';
import {z} from 'zod';

export async function POST(r:Request){return endpoint(async()=>{
 const id=await owner(r,true);
 let input:unknown;
 try{input=await readBackupTransfer(r);}
 catch(error){if(error instanceof BackupTransportError)throw new HttpError(error.status,error.message);throw error;}
 const b=z.object({revision:version,backup:z.unknown()}).parse(input),current=await load(id);
 if(current.revision!==b.revision)throw new Error('Refresh before restoring.');
 const next=await restoreBackup(id,current,b.backup);
 return json(publicState(await save(id,next,b.revision,'Restore verified backup')));
});}
