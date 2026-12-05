// The package's homepage is the only hosted backend authority. Stored capture
// destinations and page messages cannot add a server or widen host permissions.
export function hostedWorkspace(manifest){
 if(!manifest.homepage_url)return null;
 try{const url=new URL(manifest.homepage_url);if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash||['localhost','127.0.0.1'].includes(url.hostname)||url.hostname.includes('*'))return null;return url.origin;}catch{return null;}
}
