import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {build,transformSync} from 'esbuild';
import {FIREFOX_EXTENSION_ID} from '../shared/extension-identity.mjs';

export function firefoxManifest(source){
 const manifest=structuredClone(source);
 // Gecko ignores ports in match patterns. Keep permissions on loopback hosts,
 // then constrain script injection with exact-port URL globs and a relay guard.
 const pattern=value=>value.replace(/^(http:\/\/(?:localhost|127\.0\.0\.1)):\d+(\/)/,'$1$2');
 manifest.host_permissions=[...new Set(manifest.host_permissions.map(pattern))];
 for(const script of manifest.content_scripts){
  if(script.matches.some(value=>pattern(value)!==value))script.include_globs=[...(script.include_globs||script.matches)];
  script.matches=[...new Set(script.matches.map(pattern))];
 }
 manifest.background={scripts:['background-firefox.js']};
 manifest.browser_specific_settings={gecko:{id:FIREFOX_EXTENSION_ID,strict_min_version:'140.0',
  data_collection_permissions:{required:['websiteActivity','websiteContent','personallyIdentifyingInfo'],optional:['personalCommunications']}}};
 if(manifest.homepage_url){
  const home=new URL(manifest.homepage_url);
  if(home.protocol!=='https:'||home.username||home.password||home.pathname!=='/'||home.search||home.hash)throw new Error('Firefox updates require the exact HTTPS workspace origin.');
  manifest.browser_specific_settings.gecko.update_url=new URL('/extension-updates/firefox.json',home).href;
 }
 return manifest;
}

export async function prepareFirefoxExtension(directory){
 const manifest=firefoxManifest(JSON.parse(readFileSync(join(directory,'manifest.json'),'utf8')));
 // Firefox's browser.* API has the promise semantics used by Orbit. Compile the
 // same sources against it, including the popup's globalThis.chrome check.
 const define={chrome:'browser','globalThis.chrome':'globalThis.browser'};
 function convert(root){for(const entry of readdirSync(root,{withFileTypes:true})){
  const path=join(root,entry.name);
  if(entry.isDirectory())convert(path);
  else if(/\.(js|mjs)$/.test(entry.name))writeFileSync(path,transformSync(readFileSync(path,'utf8'),{define,target:'firefox140',charset:'ascii',sourcefile:path}).code);
 }}
 convert(directory);
 // Keep source labels relative to the package, not a random staging directory,
 // so Mozilla reviewers can reproduce the exact submitted file contents.
 await build({absWorkingDir:resolve(directory),entryPoints:['background.js'],outfile:'background-firefox.js',bundle:true,platform:'browser',format:'iife',target:'firefox140',charset:'ascii'});
 writeFileSync(join(directory,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 return manifest;
}
