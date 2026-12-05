import {hostedWorkspace} from '../extension/workspace-origin.js';

export function extensionWorkspace(manifest,value){
 const output=structuredClone(manifest);
 if(!value)return output;
 let url;try{url=new URL(value);}catch{throw new Error('Set ORBIT_APP_ORIGIN to the exact Orbit origin before packaging.');}
 if(url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw new Error('Extension packaging requires an origin without credentials, path or query.');
 if(['localhost','127.0.0.1'].includes(url.hostname)&&['http:','https:'].includes(url.protocol))return output;
 const origin=hostedWorkspace({homepage_url:value});
 if(!origin||url.port)throw new Error('Hosted extension packaging requires a standard HTTPS origin.');
 output.homepage_url=origin+'/';
 output.host_permissions=[...new Set([...output.host_permissions,origin+'/*'])];
 const relay=output.content_scripts.find(script=>script.js?.includes('relay.js'));
 if(!relay)throw new Error('Extension relay entry is missing.');
 relay.matches=[...new Set([...relay.matches,origin+'/*'])];
 return output;
}
