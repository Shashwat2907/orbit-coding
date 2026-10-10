import {randomBytes} from 'node:crypto';
import {readFileSync,writeFileSync,chmodSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
// Local development only. Preserve the key across restarts; never rotate an
// existing key silently or place it in a browser-visible Vite environment.
export function ensureLocalCredentialKey(file=fileURLToPath(new URL('../.dev.vars',import.meta.url))){
 let content='';try{content=readFileSync(file,'utf8');}catch(e){if(e.code!=='ENOENT')throw e;}
 const existing=content.match(/^CREDENTIAL_KEY\s*=\s*["']?([^\s"']+)/m);
 if(existing){if(Buffer.from(existing[1],'base64').length!==32)throw new Error('Local CREDENTIAL_KEY must contain a base64-encoded 32-byte key.');return;}
 const key=randomBytes(32).toString('base64');
 writeFileSync(file,content+(content&&!content.endsWith('\n')?'\n':'')+'CREDENTIAL_KEY='+key+'\n',{mode:0o600});chmodSync(file,0o600);
}
