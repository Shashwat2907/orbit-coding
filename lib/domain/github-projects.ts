import {z} from 'zod';

export const githubProjectLimit=6;
const ownerPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/i;
const repositoryPattern=/^[a-z0-9._-]{1,100}$/i;

export function githubRepository(value:string){
 const match=/^https:\/\/github\.com\/([^/]+)\/([^/]+)\/?$/i.exec(value.trim());
 if(!match)return;
 const [,owner,repository]=match;
 if(owner.length>39||!ownerPattern.test(owner)||!repositoryPattern.test(repository)||
  repository==='.'||repository==='..'||/\.git$/i.test(repository))return;
 return {owner,repository,url:`https://github.com/${owner}/${repository}`};
}

export const githubProjectSchema=z.object({
 title:z.string().trim().min(1,'Enter a project title.').max(80,'Use 80 characters or fewer for the title.'),
 url:z.string().transform((value,context)=>{
  const repository=githubRepository(value);
  if(repository)return repository.url;
  context.addIssue({code:'custom',message:'Enter an HTTPS GitHub repository link such as https://github.com/owner/repository.'});
  return z.NEVER;
 }),
 description:z.string().trim().max(240,'Use 240 characters or fewer for the description.').default(''),
}).strict();

export const githubProjectsSchema=z.array(githubProjectSchema)
 .max(githubProjectLimit,'You can save up to six GitHub projects.')
 .superRefine((projects,context)=>{
  const seen=new Set<string>();
  projects.forEach((project,index)=>{
   const key=project.url.toLowerCase();
   if(seen.has(key))context.addIssue({code:'custom',path:[index,'url'],message:'This repository is already in GitHub projects.'});
   seen.add(key);
  });
 });

export type GitHubProject=z.output<typeof githubProjectSchema>;
