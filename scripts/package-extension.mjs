import {execFileSync} from 'node:child_process';
import {copyFileSync,cpSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync,rmSync,existsSync} from 'node:fs';
import {build} from 'vite';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {extensionWorkspace} from './extension-workspace.mjs';
import {configuredDevelopmentTarget,mirrorDevelopmentBuild} from './extension-development.mjs';
import {prepareFirefoxExtension} from './extension-firefox.mjs';
import {prepareSafariExtension} from './extension-safari.mjs';
const firefox=process.argv.includes('--firefox');
const safari=process.argv.includes('--safari');
if(process.argv.slice(2).some(arg=>!['--firefox','--safari'].includes(arg))||firefox&&safari)throw new Error('Use --firefox, --safari or no arguments.');
const manifest=extensionWorkspace(JSON.parse(readFileSync('extension/manifest.json','utf8')),process.env.ORBIT_APP_ORIGIN);
const developmentTarget=firefox||safari||manifest.homepage_url?null:configuredDevelopmentTarget(process.cwd(),resolve('extension'));
import {extensionMinification,validateExtensionScripts} from './extension-validation.mjs';
await build({configFile:false,build:{outDir:'extension/assets',emptyOutDir:true,copyPublicDir:false,lib:{entry:'extension/popup.js',formats:['es'],fileName:()=> 'popup.js'},...extensionMinification,sourcemap:false}});
await build({configFile:false,build:{outDir:'extension/guide-assets',emptyOutDir:true,copyPublicDir:false,lib:{entry:'extension/guide.js',name:'OrbitGuide',formats:['iife'],fileName:()=> 'guide.js'},...extensionMinification,sourcemap:false}});
mkdirSync('extension/math',{recursive:true});
mkdirSync('extension/licenses',{recursive:true});
for(const [name,path] of [['KaTeX','node_modules/katex/LICENSE'],['Marked','node_modules/marked/LICENSE.md'],['Three','node_modules/three/LICENSE']])copyFileSync(path,'extension/licenses/'+name+'.txt');
cpSync('node_modules/katex/dist/fonts','extension/math/fonts',{recursive:true});
copyFileSync('shared/companion.mjs','extension/shared/companion.mjs');
copyFileSync('shared/replay.mjs','extension/shared/replay.mjs');
copyFileSync('shared/problem-clock.mjs','extension/shared/problem-clock.mjs');
copyFileSync('shared/speech-port.mjs','extension/shared/speech-port.mjs');
copyFileSync('shared/pcm-voice.mjs','extension/shared/pcm-voice.mjs');
// Stage host-specific metadata without changing the source manifest or local grants.
const staging=mkdtempSync(join(tmpdir(),'orbit-extension-'));
try {
 cpSync('extension',staging,{recursive:true});
 writeFileSync(join(staging,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 if(firefox)await prepareFirefoxExtension(staging);
 if(safari)await prepareSafariExtension(staging);
 const scripts=validateExtensionScripts(staging);
 for(const script of scripts)execFileSync(process.execPath,['--check',script],{stdio:'inherit'});
 console.log(`Validated ${scripts.length} extension scripts for UTF-8 and JavaScript syntax (${safari?'Safari':firefox?'Firefox/Zen':'Chromium'}).`);
 execFileSync('python3',['-c',`from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import sys
root=Path(sys.argv[1])
with ZipFile(sys.argv[2],'w',ZIP_DEFLATED) as z:
 for p in sorted(root.rglob('*')):
  if p.is_file(): z.write(p,p.relative_to(root))
`,staging,resolve(safari?'work/orbit-extension-safari-source.zip':firefox?'public/orbit-extension-firefox.zip':'public/orbit-extension.zip')],{stdio:'inherit'});
 if(safari){
  const target=resolve('work/safari-extension');
  if(existsSync(target)&&!existsSync(join(target,'background-safari.js')))throw new Error('The Safari build directory contains an unrelated package.');
  rmSync(target,{recursive:true,force:true});cpSync(staging,target,{recursive:true});
  console.log('Prepared Safari web resources in work/safari-extension. Build a containing Mac app before installation.');
 }
 if(firefox){
  const target=resolve('work/zen-extension');
  if(existsSync(target)&&JSON.parse(readFileSync(join(target,'manifest.json'),'utf8')).browser_specific_settings?.gecko?.id!=='orbit-companion@orbit.local')throw new Error('The Zen build directory contains an unrelated package.');
  rmSync(target,{recursive:true,force:true});cpSync(staging,target,{recursive:true});
  console.log('Prepared work/zen-extension for temporary installation. Permanent installation still requires Mozilla signing.');
 }
 console.log(manifest.homepage_url?'Packaged for configured HTTPS Orbit.':'Packaged for local Orbit; hosted selection is disabled.');
 if(developmentTarget){const result=mirrorDevelopmentBuild(staging,developmentTarget);console.log(`Updated loaded development folder to v${result.version}. Automatic reload waits until coding tabs and the extension popup are closed.`);}
}finally{rmSync(staging,{recursive:true,force:true});}
