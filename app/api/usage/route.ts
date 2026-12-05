import {endpoint,owner,json} from '@/lib/server/http';
import {databaseTransferStatus} from '@/lib/server/storage-services';
export async function GET(r:Request){return endpoint(async()=>json(await databaseTransferStatus(await owner(r))));}
