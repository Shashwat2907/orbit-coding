import {readFileSync,writeFileSync,readdirSync,copyFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {build,transformSync} from 'esbuild';
import {SAFARI_EXTENSION_ID} from '../shared/extension-identity.mjs';

export function safariManifest(source){
 const manifest=structuredClone(source);
 delete manifest.browser_specific_settings;delete manifest.update_url;
 manifest.permissions=[...new Set([...manifest.permissions,'scripting'])];
 const pattern=value=>value.replace(/^(http:\/\/(?:localhost|127\.0\.0\.1)):\d+(\/)/,'$1$2');
 manifest.host_permissions=[...new Set(manifest.host_permissions.map(pattern))];
 for(const script of manifest.content_scripts){
  delete script.include_globs;
  script.matches=[...new Set(script.matches.map(pattern))];
 }
 // Safari supports MAIN through scripting, but not the static manifest key.
 // Register it for future navigations and bootstrap the first permitted page.
 manifest.content_scripts=manifest.content_scripts.filter(script=>script.world!=='MAIN');
 manifest.content_scripts.unshift({matches:['https://leetcode.com/*'],js:['safari-bootstrap.js'],run_at:'document_start'});
 manifest.icons={'192':'icon-192.png','512':'icon-512.png'};
 manifest.background={service_worker:'background-safari.js'};
 return manifest;
}
export async function prepareSafariExtension(directory){
 const originalManifest=JSON.parse(readFileSync(join(directory,'manifest.json'),'utf8'));
 const manifest=safariManifest(originalManifest);
 const path=join(directory,'background.js'),source=readFileSync(path,'utf8');
 // Safari's runtime.id may contain a signing-team suffix. Use a fixed Orbit
 // protocol ID only in pairing, while retaining actual sender/runtime checks.
 const original="extensionId:chrome.runtime.id,extensionOrigin:chrome.runtime.getURL?.('').match(/^moz-extension:\\/\\/[a-f0-9-]+/)?.[0]";
 if(!source.includes(original))throw new Error('Review Safari pairing adaptation after the background source changed.');
 const origin="chrome.runtime.getURL('').match(/^safari-web-extension:\\/\\/[a-f0-9-]+/i)?.[0]";
 writeFileSync(path,source.replace(original,'extensionId:'+JSON.stringify(SAFARI_EXTENSION_ID)+',extensionOrigin:'+origin));
 const relayPath=join(directory,'relay.js'),relay=readFileSync(relayPath,'utf8');
 const guard="if(!(rule?.include_globs||rule?.matches||[]).includes(location.origin+'/*'))return;";
 if(!relay.includes(guard))throw new Error('Review Safari relay guard after its source changed.');
 const exact=originalManifest.content_scripts.find(script=>script.js.includes('relay.js'));
 writeFileSync(relayPath,relay.replace(guard,'if(!'+JSON.stringify(exact.include_globs||exact.matches)+".includes(location.origin+'/*'))return;"));
 const editor=join(directory,'editor.js');
 writeFileSync(editor,"(()=>{if(window.__orbitSafariEditorBridge)return;window.__orbitSafariEditorBridge=true;\n"+readFileSync(editor,'utf8')+'\n})();\n');
 writeFileSync(join(directory,'safari-bootstrap.js'),"browser.runtime.sendMessage({type:'safari-main-world'}).catch(()=>{});\n");
 const mainScripts=[{id:'orbit-platform-main',matches:['https://leetcode.com/*'],js:['platform-bridge.js'],world:'MAIN',runAt:'document_start',persistAcrossSessions:true},{id:'orbit-editor-main',matches:['https://leetcode.com/*'],js:['editor.js'],world:'MAIN',runAt:'document_idle',persistAcrossSessions:true}];
 writeFileSync(path,readFileSync(path,'utf8')+`
// Safari-only installation: fixed packaged files, never page-supplied code.
const safariMainScripts=${JSON.stringify(mainScripts)};
const safariRegistration=browser.scripting.getRegisteredContentScripts({ids:safariMainScripts.map(s=>s.id)}).then(async current=>{
 const known=new Set(current.map(s=>s.id));
 const update=safariMainScripts.filter(s=>known.has(s.id)),add=safariMainScripts.filter(s=>!known.has(s.id));
 if(update.length)await browser.scripting.updateContentScripts(update);
 if(add.length)await browser.scripting.registerContentScripts(add);
}).catch(error=>browser.storage.local.set({lastError:'Safari editor bridge: '+error.message}));
browser.runtime.onMessage.addListener((message,sender,respond)=>{
 if(message.type!=='safari-main-world')return;
 if(sender.id!==browser.runtime.id||sender.frameId!==0||!sender.tab||!/^https:\\/\\/leetcode\\.com\\//.test(sender.tab.url||'')){respond({ok:false});return;}
 safariRegistration.then(()=>browser.scripting.executeScript({target:{tabId:sender.tab.id,frameIds:[0]},world:'MAIN',files:['platform-bridge.js','editor.js']})).then(()=>respond({ok:true}),error=>{browser.storage.local.set({lastError:'Safari editor bridge: '+error.message});respond({ok:false});});return true;
});
`);
 for(const size of [192,512])copyFileSync(new URL('../public/icon-'+size+'.png',import.meta.url),join(directory,'icon-'+size+'.png'));
 const define={chrome:'browser','globalThis.chrome':'globalThis.browser'};
 function convert(root){for(const entry of readdirSync(root,{withFileTypes:true})){
  const file=join(root,entry.name);if(entry.isDirectory())convert(file);
  else if(/\.(js|mjs)$/.test(entry.name))writeFileSync(file,transformSync(readFileSync(file,'utf8'),{define,target:'safari18',charset:'ascii',sourcefile:file}).code);
 }}
 convert(directory);
 await build({absWorkingDir:resolve(directory),entryPoints:['background.js'],outfile:'background-safari.js',bundle:true,platform:'browser',format:'iife',target:'safari18',charset:'ascii'});
 writeFileSync(join(directory,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');return manifest;
}
