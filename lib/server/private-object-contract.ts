import {createHash} from 'node:crypto';
import {z} from 'zod';

export const MAX_OBJECT_BYTES = 5_000_000;
export const objectDigest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
export function ownedObjectKey(owner: string, key: string) {
  z.string().guid().parse(owner);
  const parts = key.split('/');
  if (key.length > 1024 || parts[0] !== owner || !['attempts', 'replay', 'cache'].includes(parts[1])
    || parts.length < 3 || parts.some(part => !/^[a-zA-Z0-9_.-]+$/.test(part) || part === '.' || part === '..')) {
    throw new Error('Object access denied.');
  }
  return key;
}
export interface PrivateObjects {
  readonly needsWorkspaceBeforeCopy?:true;
  get(owner: string, key: string): Promise<Uint8Array | null>;
  putImmutable(owner: string, key: string, bytes: Uint8Array, contentType: string): Promise<void>;
  removeReplay(owner: string, keys: string[]): Promise<void>;
  putImmutableBatch?(owner:string,values:{key:string;bytes:Uint8Array;contentType:string}[]):Promise<void>;
  verifyImmutableBatch?(owner:string,values:{key:string;sha256:string;bytes:number}[]):Promise<void>;
  missingImmutableKeys?(owner:string,keys:string[]):Promise<string[]>;
}
