import {spawn} from 'node:child_process';
import {watch} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {configuredDevelopmentTarget} from './extension-development.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
if (!configuredDevelopmentTarget(root, resolve(root, 'extension'))) throw new Error('Configure the existing loaded folder with npm run setup:extension-dev -- /absolute/folder first.');
let timer, child, pending = false, stopping = false;
function build() {
  if (stopping) return;
  if (child) { pending = true; return; }
  pending = false;
  child = spawn(process.execPath, ['scripts/package-extension.mjs'], {cwd:root, env:process.env, stdio:'inherit'});
  child.on('error', error => console.error('Extension build could not start:', error.message));
  child.on('close', code => {
    child = null;
    if (code) console.error('Extension build failed; no new development revision was advertised.');
    if (pending && !stopping) build();
  });
}
const watchers = ['extension','shared','lib/domain'].map(directory => watch(resolve(root, directory), {recursive:true}, (_event, filename) => {
  const name = String(filename || '').replaceAll('\\','/');
  if (!/\.(?:[cm]?js|tsx?|css|json)$/.test(name)) return;
  if (directory === 'extension' && /^(?:assets|guide-assets|math|licenses|shared)\//.test(name)) return;
  clearTimeout(timer);
  timer = setTimeout(build, 750);
}));
function stop() {
  stopping = true; clearTimeout(timer);
  for (const watcher of watchers) watcher.close();
  // Let an in-progress build finish; interrupting the copy could leave mixed files.
}
process.on('SIGINT', stop); process.on('SIGTERM', stop);
console.log('Watching Orbit extension sources. Valid builds update the existing loaded folder automatically.');
build();
