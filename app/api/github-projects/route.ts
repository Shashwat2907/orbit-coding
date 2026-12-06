import {z} from 'zod';
import {githubProjectsSchema} from '@/lib/domain/github-projects';
import {body,endpoint,json,owner,version} from '@/lib/server/http';
import {publicState} from '@/lib/server/credentials';
import {Conflict,load,save} from '@/lib/server/store';

export async function PUT(request:Request){
 return endpoint(async()=>{
  const account=await owner(request,true);
  const input=z.object({revision:version,expectedProjects:githubProjectsSchema,projects:githubProjectsSchema}).strict().parse(await body(request));
  const workspace=await load(account);
  if(workspace.revision!==input.revision||JSON.stringify(githubProjectsSchema.parse(workspace.githubProjects||[]))!==JSON.stringify(input.expectedProjects))throw new Conflict('Your workspace changed. Review your current GitHub projects before saving again.');
  workspace.githubProjects=input.projects;
  return json(publicState(await save(account,workspace,input.revision,'Update GitHub projects')));
 });
}
