import {endpoint,json,owner} from '@/lib/server/http';
import {readProcessing} from '@/lib/server/learning-reads';
import {processingStatus} from '@/lib/domain/processing-status';

export async function GET(request:Request) {
  return endpoint(async()=>json(processingStatus(await readProcessing(await owner(request)))));
}
