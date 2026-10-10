import {execFileSync} from 'node:child_process';
import {copyFileSync} from 'node:fs';
import {build} from 'vite';
await build({configFile:false,build:{outDir:'extension/assets',emptyOutDir:true,lib:{entry:'extension/popup.js',formats:['es'],fileName:()=> 'popup.js'},minify:true,sourcemap:false}});
copyFileSync('shared/companion.mjs','extension/shared/companion.mjs');
copyFileSync('shared/replay.mjs','extension/shared/replay.mjs');
execFileSync('python3',['-c',`from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
root=Path('extension')
with ZipFile('public/orbit-extension.zip','w',ZIP_DEFLATED) as z:
 for p in sorted(root.rglob('*')):
  if p.is_file(): z.write(p,p.relative_to(root))
`],{stdio:'inherit'});
