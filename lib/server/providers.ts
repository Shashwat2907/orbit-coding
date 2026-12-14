import {refreshCodeforces} from './codeforces-sync';
import {providerRequest} from './provider-http';
import {refreshLeetcode} from './leetcode-sync';
import type {Workspace} from '../domain/types';
import {config} from './credentials';
import {handleProvider,providerHandle} from '../domain/provider-handle';
import {recordSubmissionCheck} from '../domain/profile';
export async function refreshProvider(s:Workspace,owner:string,provider:string,signal?:AbortSignal){if(provider==='github')throw new Error('GitHub commit import is retired.');const request=(url:string,options?:RequestInit)=>providerRequest(url,{...options,signal});const connection=s.connections.find(c=>c.id===provider);if(!connection)throw new Error('Connection not found.');const rawHandle=handleProvider(provider)?s.identity?.handles[provider]:undefined;if(handleProvider(provider)&&!rawHandle){connection.status='not_connected';connection.message='Connect your '+connection.label+' handle before refreshing activity.';return connection;}const previous=connection.submissionCheck;
 if(rawHandle&&previous&&previous.handle!==rawHandle.toLowerCase()){
  delete connection.data;
  delete connection.stats;
  delete connection.profileUpdatedAt;
 }
 try{const handle=rawHandle?providerHandle.parse(rawHandle):'';const c=await config(s);if(provider==='codeforces'){await refreshCodeforces(s,owner,connection,handle,c,request);}
else if(provider==='leetcode'){await refreshLeetcode(s,owner,connection,handle,request);if(connection.status==='error')return connection;}
else throw new Error('Use the dedicated calendar or sheet setup action.');connection.lastSync=new Date().toISOString();}catch(e){connection.status='error';if(rawHandle){if(connection.submissionCheck===previous)recordSubmissionCheck(connection,rawHandle,{outcome:'failed'});connection.message='Source refresh could not finish. Saved activity is retained.';}else connection.message=e instanceof Error?e.message:'Refresh failed.';}return connection;}
