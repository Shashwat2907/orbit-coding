import {constants} from 'node:fs';
import {link, lstat, mkdir, open, unlink} from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {MAX_OBJECT_BYTES, objectDigest, ownedObjectKey, type PrivateObjects} from './private-object-contract.ts';

function isMissing(error: unknown) {return (error as NodeJS.ErrnoException)?.code === 'ENOENT';}
function containedBy(child: string, parent: string) {
  const relative = path.relative(parent, child);
  return relative === '' || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative));
}

/** Private persistent disk, served only through the existing owner-checked API.
 * The directory must have a single trusted OS owner; it is never a public mount.
 * Publishing uses an exclusive hard link after fsync, so readers see whole files
 * and concurrent retries cannot replace another object's bytes. */
export class FilesystemPrivateObjects implements PrivateObjects {
  private readonly root: string;
  constructor(root: string) {
    if (!path.isAbsolute(root) || path.resolve(root) === path.parse(root).root) throw new Error('Private storage needs an absolute dedicated directory.');
    this.root = path.resolve(root);
    if (containedBy(this.root, path.resolve('public')) || containedBy(path.resolve('public'), this.root)) {
      throw new Error('Private storage must be separate from public application files.');
    }
    if (typeof process.getuid !== 'function' || !constants.O_NOFOLLOW) throw new Error('Private filesystem storage requires a supported Unix server.');
  }
  private async rootDirectory() {
    // Check existing ancestors before creating anything; recursive mkdir alone
    // would follow an operator-supplied symlink outside the intended volume.
    let current = path.parse(this.root).root;
    for (const part of this.root.slice(current.length).split(path.sep)) {
      current = path.join(current, part);
      try {await mkdir(current, {mode: 0o700});} catch (error) {if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;}
      const stat = await lstat(current);
      if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('Private storage directory is unsafe.');
      if (current === this.root && ((stat.mode & 0o077) !== 0 || stat.uid !== process.getuid!())) {
        throw new Error('Private storage directory must be owned by the server user and have mode 0700.');
      }
    }
  }
  async verifyConfiguration() {await this.rootDirectory();}
  private async destination(owner: string, key: string, create: boolean) {
    ownedObjectKey(owner, key);
    await this.rootDirectory();
    let current = this.root;
    const parts = key.split('/');
    for (const part of parts.slice(0, -1)) {
      current = path.join(current, part);
      if (create) {
        try {await mkdir(current, {mode: 0o700});} catch (error) {if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;}
      }
      let stat;
      try {stat = await lstat(current);} catch (error) {if (!create && isMissing(error)) return null; throw error;}
      if (!stat.isDirectory() || stat.isSymbolicLink() || (stat.mode & 0o077) !== 0 || stat.uid !== process.getuid!()) {
        throw new Error('Private object directory is unsafe.');
      }
    }
    return path.join(current, parts[parts.length - 1]);
  }
  private async readFile(file: string) {
    let handle;
    try {handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW);} catch (error) {if (isMissing(error)) return null; throw error;}
    try {
      const stat = await handle.stat();
      if (!stat.isFile() || stat.size > MAX_OBJECT_BYTES || (stat.mode & 0o077) !== 0 || stat.uid !== process.getuid!()) {
        throw new Error('Private object file is unsafe or exceeds the supported size.');
      }
      const bytes = await handle.readFile();
      if (bytes.byteLength > MAX_OBJECT_BYTES) throw new Error('Private object exceeds the supported size.');
      return new Uint8Array(bytes);
    } finally {await handle.close();}
  }
  async get(owner: string, key: string) {
    const file = await this.destination(owner, key, false);
    return file ? this.readFile(file) : null;
  }
  async putImmutable(owner: string, key: string, bytes: Uint8Array, contentType: string) {
    ownedObjectKey(owner, key);
    if (bytes.byteLength > MAX_OBJECT_BYTES) throw new Error('Private object exceeds the supported size.');
    if (!['text/plain', 'application/json'].includes(contentType)) throw new Error('Unsupported private object type.');
    const file = (await this.destination(owner, key, true))!;
    const temporary = path.join(path.dirname(file), '.pending-' + randomUUID());
    try {
      const handle = await open(temporary, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600);
      try {await handle.writeFile(bytes); await handle.sync();} finally {await handle.close();}
      try {await link(temporary, file);} catch (error) {if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;}
      const stored = await this.readFile(file);
      if (!stored || objectDigest(stored) !== objectDigest(bytes)) throw new Error('Private object verification failed; existing content was not overwritten.');
      // Persist the directory entry as well as the contents before acknowledging.
      const directory = await open(path.dirname(file), constants.O_RDONLY);
      try {await directory.sync();} finally {await directory.close();}
    } finally {await unlink(temporary).catch(error => {if (!isMissing(error)) throw error;});}
  }
  async removeReplay(owner: string, keys: string[]) {
    ownedObjectKey(owner, owner + '/replay/check');
    // Validate the complete batch before deleting any files.
    for (const key of keys) {ownedObjectKey(owner, key); if (!key.startsWith(owner + '/replay/')) throw new Error('Replay cleanup cannot remove submitted code.');}
    const files = await Promise.all(keys.map(key => this.destination(owner, key, false)));
    for (const file of files) {
      if (!file) continue;
      try {const stat = await lstat(file); if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('Replay object file is unsafe.');}
      catch (error) {if (isMissing(error)) continue; throw error;}
    }
    for (const file of files) if (file) await unlink(file).catch(error => {if (!isMissing(error)) throw error;});
    for (const parent of new Set(files.filter((file): file is string => Boolean(file)).map(file => path.dirname(file)))) {
      const directory = await open(parent, constants.O_RDONLY);
      try {await directory.sync();} finally {await directory.close();}
    }
  }
}
