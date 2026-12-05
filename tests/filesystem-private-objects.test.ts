import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chmod, lstat, mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {FilesystemPrivateObjects} from '../lib/server/filesystem-private-objects.ts';
import {privateObjectsFromEnvironment} from '../lib/server/private-objects.ts';
import {ZodError} from 'zod';
const owner = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
const bytes = (text: string) => new TextEncoder().encode(text);
async function fixture() {
  const base = await mkdtemp(path.join(await realpath(tmpdir()), 'orbit-private-objects-'));
  const root = path.join(base, 'objects');
  return {base, root, objects: new FilesystemPrivateObjects(root), close: () => rm(base, {recursive: true, force: true})};
}
test('filesystem selection is explicit and requires no Supabase configuration', async () => {
  const f = await fixture(); try {
    const objects = privateObjectsFromEnvironment({ORBIT_OBJECT_STORAGE: 'filesystem', ORBIT_OBJECT_DIRECTORY: f.root});
    assert(objects instanceof FilesystemPrivateObjects);
    await objects.verifyConfiguration();
    const key = owner + '/attempts/code.txt';
    await objects.putImmutable(owner, key, bytes('int x = 1;'), 'text/plain');
    assert.equal(new TextDecoder().decode(await objects.get(owner, key) ?? undefined), 'int x = 1;');
    assert.throws(() => privateObjectsFromEnvironment({ORBIT_OBJECT_STORAGE: 'unknown'}));
    assert.throws(() => privateObjectsFromEnvironment({ORBIT_OBJECT_STORAGE: 'filesystem'}));
    assert.throws(() => privateObjectsFromEnvironment({ORBIT_OBJECT_DIRECTORY: f.root}), error=>error instanceof ZodError
      && ['url','key','bucket'].every(field=>error.issues.some(issue=>issue.path[0]===field)));
  } finally {await f.close();}
});
test('private disk preserves snapshots across adapter restarts and denies foreign/path access', async () => {
  const f = await fixture(); try {
    const key = owner + '/attempts/code.txt';
    for (const invalid of [other + '/attempts/code.txt', owner + '/attempts/../code', owner + '/replay/%2e%2e/x', owner + '/attempts//x']) {
      await assert.rejects(f.objects.get(owner, invalid));
      await assert.rejects(f.objects.putImmutable(owner, invalid, bytes('bad'), 'text/plain'));
    }
    await assert.rejects(lstat(f.root), {code: 'ENOENT'});
    await f.objects.putImmutable(owner, key, bytes('saved'), 'text/plain');
    assert.deepEqual(await new FilesystemPrivateObjects(f.root).get(owner, key), bytes('saved'));
    assert.equal(await f.objects.get(owner, owner + '/attempts/missing.txt'), null);
    assert.equal((await lstat(f.root)).mode & 0o777, 0o700);
    assert.equal((await lstat(path.join(f.root, key))).mode & 0o777, 0o600);
  } finally {await f.close();}
});
test('concurrent immutable disk writes publish complete bytes and preserve the first version', async () => {
  const f = await fixture(); try {
    const key = owner + '/attempts/code.txt', original = bytes('x'.repeat(200_000));
    await Promise.all(Array.from({length: 6}, () => f.objects.putImmutable(owner, key, original, 'text/plain')));
    assert.deepEqual(await f.objects.get(owner, key), original);
    await assert.rejects(f.objects.putImmutable(owner, key, bytes('different'), 'text/plain'), /not overwritten/);
    assert.deepEqual(await f.objects.get(owner, key), original);
    assert.deepEqual(await readdir(path.join(f.root, owner, 'attempts')), ['code.txt']);
    const race = owner + '/attempts/race.txt';
    const results = await Promise.allSettled(['left', 'right'].map(s => f.objects.putImmutable(owner, race, bytes(s), 'text/plain')));
    assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
    assert(['left', 'right'].includes(new TextDecoder().decode((await f.objects.get(owner, race))!)));
  } finally {await f.close();}
});
test('filesystem root must be private, dedicated and outside public assets', async () => {
  assert.throws(() => new FilesystemPrivateObjects('relative/path'), /absolute/);
  assert.throws(() => new FilesystemPrivateObjects('/'), /dedicated/);
  assert.throws(() => new FilesystemPrivateObjects(path.resolve('public/objects')), /public/);
  assert.throws(() => new FilesystemPrivateObjects(process.cwd()), /public/);
  const f = await fixture(); try {
    await mkdir(f.root, {mode: 0o755}); await chmod(f.root, 0o755);
    await assert.rejects(f.objects.verifyConfiguration(), /0700/);
    await chmod(f.root, 0o700); await f.objects.verifyConfiguration();
  } finally {await f.close();}
});
test('symlink roots, object directories and file targets are never followed', async () => {
  const f = await fixture(); try {
    const outside = path.join(f.base, 'outside'); await mkdir(outside, {mode: 0o700});
    await symlink(outside, f.root);
    await assert.rejects(f.objects.verifyConfiguration(), /unsafe/);
    await rm(f.root); await f.objects.verifyConfiguration();
    await symlink(outside, path.join(f.root, owner));
    await assert.rejects(f.objects.putImmutable(owner, owner + '/attempts/x', bytes('bad'), 'text/plain'), /unsafe/);
    assert.deepEqual(await readdir(outside), []);
    await rm(path.join(f.root, owner));
    const key = owner + '/attempts/safe.txt'; await f.objects.putImmutable(owner, key, bytes('safe'), 'text/plain');
    const secret = path.join(outside, 'secret'); await writeFile(secret, 'untouched', {mode: 0o600});
    const target = path.join(f.root, owner, 'attempts', 'linked.txt'); await symlink(secret, target);
    await assert.rejects(f.objects.get(owner, owner + '/attempts/linked.txt'));
    await assert.rejects(f.objects.putImmutable(owner, owner + '/attempts/linked.txt', bytes('bad'), 'text/plain'));
    assert.equal(await readFile(secret, 'utf8'), 'untouched');
    const ancestor = path.join(f.base, 'ancestor'); await symlink(outside, ancestor);
    await assert.rejects(new FilesystemPrivateObjects(path.join(ancestor, 'new-storage')).verifyConfiguration(), /unsafe/);
    assert.deepEqual(await readdir(outside), ['secret']);
  } finally {await f.close();}
});
test('filesystem replay cleanup validates whole batches and never deletes attempts', async () => {
  const f = await fixture(); try {
    await assert.rejects(f.objects.removeReplay('invalid', []));
    const replay = owner + '/replay/episode/a.json', code = owner + '/attempts/code.txt';
    await f.objects.putImmutable(owner, replay, bytes('{}'), 'application/json');
    await f.objects.putImmutable(owner, code, bytes('saved'), 'text/plain');
    await assert.rejects(f.objects.removeReplay(owner, [replay, code]), /submitted code/);
    assert.deepEqual(await f.objects.get(owner, replay), bytes('{}'));
    await assert.rejects(f.objects.removeReplay(other, [replay]));
    await f.objects.removeReplay(owner, [replay, owner + '/replay/missing.json']);
    await f.objects.removeReplay(owner, [replay]);
    assert.equal(await f.objects.get(owner, replay), null);
    assert.deepEqual(await f.objects.get(owner, code), bytes('saved'));
  } finally {await f.close();}
});
test('disk objects enforce existing size/type limits and reject public file permissions', async () => {
  const f = await fixture(); try {
    const key = owner + '/attempts/code.txt';
    await assert.rejects(f.objects.putImmutable(owner, key, new Uint8Array(5_000_001), 'text/plain'), /size/);
    await assert.rejects(f.objects.putImmutable(owner, key, bytes('x'), 'text/html'), /type/);
    await f.objects.putImmutable(owner, key, bytes('saved'), 'text/plain');
    await chmod(path.join(f.root, key), 0o644);
    await assert.rejects(f.objects.get(owner, key), /unsafe/);
  } finally {await f.close();}
});
