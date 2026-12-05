import {createHash, randomUUID} from 'node:crypto';
import {copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {dirname, isAbsolute, join, relative, resolve} from 'node:path';

export const developmentConfig = '.extension-development.json';

function noLinks(directory) {
  if (lstatSync(directory).isSymbolicLink()) throw new Error('The development extension folder must not contain symbolic links.');
  for (const entry of readdirSync(directory, {withFileTypes:true})) {
    const path = join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error('The development extension folder must not contain symbolic links.');
    if (entry.isDirectory()) noLinks(path);
  }
}

export function validateDevelopmentTarget(target, source) {
  if (!isAbsolute(target)) throw new Error('Use the absolute path of the existing loaded Orbit folder.');
  const path = resolve(target), original = resolve(source);
  if (path === original || !relative(path, original).startsWith('..') || !relative(original, path).startsWith('..')) {
    throw new Error('The loaded development folder must be separate from extension source.');
  }
  noLinks(path);
  const manifest = JSON.parse(readFileSync(join(path, 'manifest.json'), 'utf8'));
  if (manifest.name !== 'Orbit companion' || manifest.manifest_version !== 3) throw new Error('That folder is not an existing Orbit companion installation.');
  return path;
}

export function configuredDevelopmentTarget(root, source) {
  const path = join(root, developmentConfig);
  if (!existsSync(path)) return null;
  const config = JSON.parse(readFileSync(path, 'utf8'));
  if (config.schema !== 1 || typeof config.directory !== 'string') throw new Error('Invalid local extension development configuration.');
  return validateDevelopmentTarget(config.directory, source);
}

function files(directory, prefix = '') {
  return readdirSync(directory, {withFileTypes:true}).sort((a,b) => a.name.localeCompare(b.name)).flatMap(entry => {
    const path = join(directory, entry.name), name = prefix + entry.name;
    if (entry.isSymbolicLink()) throw new Error('Extension packages must not contain symbolic links.');
    return entry.isDirectory() ? files(path, name + '/') : [name];
  });
}

function atomicWrite(path, contents) {
  mkdirSync(dirname(path), {recursive:true});
  const temporary = path + '.orbit-' + randomUUID();
  try { writeFileSync(temporary, contents); renameSync(temporary, path); }
  finally { rmSync(temporary, {force:true}); }
}

// Only the explicitly configured local installation receives the reloader.
// Downloadable/hosted packages remain normal packaged extensions.
export function mirrorDevelopmentBuild(source, target) {
  target = validateDevelopmentTarget(target, source);
  const manifest = JSON.parse(readFileSync(join(source, 'manifest.json'), 'utf8'));
  if (manifest.homepage_url) throw new Error('Hosted packages cannot overwrite a local development installation.');
  const names = files(source), hash = createHash('sha256');
  for (const name of names) hash.update(name).update('\0').update(readFileSync(join(source, name))).update('\0');
  const revision = hash.digest('hex');
  const marker = join(target, 'development-build.json');
  // An incomplete copy is never advertised as ready to the running worker.
  rmSync(marker, {force:true});
  for (const name of names.filter(name => name !== 'manifest.json')) {
    const destination = join(target, name);
    mkdirSync(dirname(destination), {recursive:true});
    copyFileSync(join(source, name), destination);
  }
  atomicWrite(join(target, 'development-background.js'),
    `import {developmentIdle} from './background.js';\nimport {startDevelopmentUpdates} from './development-updates.js';\nstartDevelopmentUpdates({revision:${JSON.stringify(revision)}, idle:developmentIdle});\n`);
  manifest.background = {service_worker:'development-background.js', type:'module'};
  atomicWrite(join(target, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  atomicWrite(marker, JSON.stringify({schema:1, revision}) + '\n');
  return {revision, directory:target, version:manifest.version};
}
