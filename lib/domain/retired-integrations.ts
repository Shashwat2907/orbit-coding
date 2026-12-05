import type {Workspace} from './types.ts';

// Old archives and stale clients may still contain Sheets metadata. Retire only
// its write-back machinery; imported learning records and their provenance stay.
export function retireSheets(s:Workspace){
 const jobs=s.jobs.filter(job=>job.kind==='sheets').length;
 const connections=s.connections.filter(connection=>connection.id==='sheets').length;
 s.jobs=s.jobs.filter(job=>job.kind!=='sheets');
 s.connections=s.connections.filter(connection=>connection.id!=='sheets');
 s.searchIndex=(s.searchIndex||[]).filter(entry=>entry.id!=='sheets');
 const credentials=['GOOGLE_ACCESS_TOKEN','GOOGLE_REFRESH_TOKEN','GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET'];
 let removedCredentials=0;
 for(const key of credentials)if(s._credentials&&Object.hasOwn(s._credentials,key)){delete s._credentials[key];removedCredentials++;}
 const baselines=Object.keys(s.sheetBaselines||{}).length;s.sheetBaselines={};
 return {jobs,connections,credentials:removedCredentials,baselines};
}
