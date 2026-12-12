import {importHostedSubmissionHeads} from '@/lib/server/hosted-submission-import';
import {scheduledProcessing} from '@/lib/server/scheduled-processing';
import {synchronize} from '@/lib/server/synchronization';
import {workspaceRepository,readRuntimeValue,writeRuntimeValue} from '@/lib/server/storage-services-node';

export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=240;
export async function GET(request:Request){
 return scheduledProcessing(request,process.env,{
  importSubmissions:importHostedSubmissionHeads,
  revision:owner=>workspaceRepository().readRevision(owner),
  read:owner=>readRuntimeValue(owner,'worker-status'),write:writeRuntimeValue,synchronize,
  log:event=>console.info(JSON.stringify(event)),
 });
}
