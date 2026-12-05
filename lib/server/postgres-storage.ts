import {PostgresWorkspaceRepository, type TransactionalSql} from './postgres-repository.ts';
import {objectDigest, type PrivateObjects} from './private-objects.ts';
import type {HistoryKind, HistoryOptions} from './storage-types.ts';
import {MissingCodeError} from './code-unavailable.ts';

/** Domain-facing storage services, independent of framework and pool creation. */
export class PostgresStorageServices {
  readonly workspace: PostgresWorkspaceRepository;
  private readonly objects: PrivateObjects;
  constructor(db: TransactionalSql, objects: PrivateObjects) {
    this.workspace = new PostgresWorkspaceRepository(db); this.objects = objects;
  }
  async snapshot(owner: string, id: string, code: string) {
    if (!/^[a-zA-Z0-9_.-]{1,240}$/.test(id) || id === '.' || id === '..') throw new Error('Invalid code snapshot identifier.');
    const bytes = new TextEncoder().encode(code);
    // Editable chat and backup records may reuse an ID. Keep each source version.
    const key = `${owner}/attempts/${id}-${objectDigest(bytes)}.txt`;
    await this.objects.putImmutable(owner, key, bytes, 'text/plain');
    return key;
  }
  async readCode(owner: string, key?: string) {
    if (!key) return '';
    const bytes = await this.objects.get(owner, key);
    if (!bytes) throw new MissingCodeError();
    return new TextDecoder().decode(bytes);
  }
  async readHistory(owner: string, kind: HistoryKind, options: HistoryOptions) {
    const result = await this.workspace.history(owner, kind, options);
    return {...result, next: result.next ? result.next.at+'|'+result.next.id : null};
  }
}
