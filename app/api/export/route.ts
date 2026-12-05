import {endpoint,owner,json,HttpError} from '@/lib/server/http';
import {load} from '@/lib/server/store';
import {exportBackup} from '@/lib/server/backup';
import {BACKUP_GZIP_TYPE,BackupTransportError,compressBackup} from '@/lib/domain/backup-transport';

export async function GET(r:Request){return endpoint(async()=>{
 const id=await owner(r),backup=await exportBackup(id,await load(id));
 if(r.headers.get('accept')!==BACKUP_GZIP_TYPE)return json(backup);
 try{return new Response(await compressBackup(backup),{headers:{'Content-Type':BACKUP_GZIP_TYPE,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Accept'}});}
 catch(error){if(error instanceof BackupTransportError)throw new HttpError(error.status,error.message);throw error;}
});}
