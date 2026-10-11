import {execFileSync} from 'node:child_process';
import {copyFileSync,cpSync,mkdirSync} from 'node:fs';
import {build} from 'vite';
await build({configFile:false,build:{outDir:'extension/assets',emptyOutDir:true,copyPublicDir:false,lib:{entry:'extension/popup.js',formats:['es'],fileName:()=> 'popup.js'},minify:true,sourcemap:false}});
await build({configFile:false,build:{outDir:'extension/guide-assets',emptyOutDir:true,copyPublicDir:false,lib:{entry:'extension/guide.js',name:'OrbitGuide',formats:['iife'],fileName:()=> 'guide.js'},minify:true,sourcemap:false}});
mkdirSync('extension/math',{recursive:true});
mkdirSync('extension/licenses',{recursive:true});
for(const [name,path] of [['KaTeX','node_modules/katex/LICENSE'],['Marked','node_modules/marked/LICENSE.md'],['Three','node_modules/three/LICENSE']])copyFileSync(path,'extension/licenses/'+name+'.txt');
cpSync('node_modules/katex/dist/fonts','extension/math/fonts',{recursive:true});
copyFileSync('shared/companion.mjs','extension/shared/companion.mjs');
copyFileSync('shared/replay.mjs','extension/shared/replay.mjs');
execFileSync('python3',['-c',`from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
root=Path('extension')
with ZipFile('public/orbit-extension.zip','w',ZIP_DEFLATED) as z:
 for p in sorted(root.rglob('*')):
  if p.is_file(): z.write(p,p.relative_to(root))
`],{stdio:'inherit'});
