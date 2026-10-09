import {endpoint,owner,json} from '@/lib/server/http';import {load} from '@/lib/server/store';import {exportBackup} from '@/lib/server/backup';
export async function GET(r:Request){return endpoint(async()=>{const id=await owner(r);return json(await exportBackup(id,await load(id)));});}
