import type {Workspace} from '../domain/types';

export async function workspaceTag(owner:string,revision:number){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(owner));
 const scope=Array.from(new Uint8Array(hash).slice(0,16),byte=>byte.toString(16).padStart(2,'0')).join('');
 return `W/"orbit-workspace-1-${scope}-${revision}"`;
}
const matches=(header:string,tag:string)=>header.split(',').some(value=>value.trim()==='*'||value.trim().replace(/^W\//,'')===tag.replace(/^W\//,''));
type Read={owner:string;condition:string|null;revision:()=>Promise<number|null>;load:()=>Promise<Workspace>;project:(state:Workspace)=>unknown};
export async function workspaceResponse(read:Read){
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
 if(read.condition){
  const revision=await read.revision();
  if(revision!==null){const tag=await workspaceTag(read.owner,revision);if(matches(read.condition,tag))return new Response(null,{status:304,headers:{...headers,ETag:tag}});}
 }
 const state=await read.load(),tag=await workspaceTag(read.owner,state.revision);
 return Response.json(read.project(state),{headers:{...headers,ETag:tag}});
}
