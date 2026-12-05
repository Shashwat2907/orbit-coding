import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync,type SQLInputValue} from 'node:sqlite';
import {PGlite} from '@electric-sql/pglite';
import {D1WorkspaceRepository} from '../../lib/server/record-repository.ts';
import {PostgresWorkspaceRepository,type TransactionalSql} from '../../lib/server/postgres-repository.ts';
import {D1LearningReads} from '../../lib/server/learning-reads-d1.ts';
import {PostgresLearningReads} from '../../lib/server/postgres-learning-reads.ts';
import {ownedObjectKey,type PrivateObjects} from '../../lib/server/private-objects.ts';
import type {Workspace} from '../../lib/domain/types';
export const alice='00000000-0000-4000-8000-000000000001',bob='00000000-0000-4000-8000-000000000002';

export async function learningStorage(backend:'d1'|'postgres',state:Workspace,other:Workspace) {
  const values=new Map<string,Uint8Array>();
  const objects:PrivateObjects={get:async(owner,key)=>{ownedObjectKey(owner,key);return values.get(key)||null;},
    putImmutable:async(owner,key,bytes)=>{ownedObjectKey(owner,key);const old=values.get(key);if(old&&Buffer.compare(old,bytes))throw new Error('Immutable object conflict.');values.set(key,bytes);},
    removeReplay:async(owner,keys)=>{for(const key of keys){ownedObjectKey(owner,key);if(!key.startsWith(owner+'/replay/'))throw new Error('Wrong object type.');values.delete(key);}}};
  const bucket={get:async(key:string)=>values.has(key)?{text:async()=>new TextDecoder().decode(values.get(key))}:null,
    put:async(key:string,value:string)=>{values.set(key,new TextEncoder().encode(value));},
    delete:async(input:string|string[])=>{for(const key of typeof input==='string'?[input]:input)values.delete(key);}};
  if(backend==='postgres') {
    const db=new PGlite();await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE orbit_test; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);');
    await db.exec(readFileSync('lib/server/postgres-workspace.sql','utf8'));
    await db.query('INSERT INTO auth.users VALUES($1),($2)',[alice,bob]);
    await db.exec('GRANT USAGE ON SCHEMA orbit_runtime TO orbit_test; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA orbit_runtime TO orbit_test; SET ROLE orbit_test;');
    const sql=db as unknown as TransactionalSql,repository=new PostgresWorkspaceRepository(sql);
    await repository.initialize(alice,state);await repository.initialize(bob,other);
    return {reader:new PostgresLearningReads(sql),repository,sql,objects,values,bucket,d1:undefined,close:()=>db.close()};
  }
  const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');
  for(const file of readdirSync('drizzle').filter(name=>name.endsWith('.sql')).sort())sqlite.exec(readFileSync('drizzle/'+file,'utf8'));
  const api={prepare(statement:string){let parameters:SQLInputValue[]=[];return {
    bind(...args:unknown[]){parameters=args as SQLInputValue[];return this;},
    execute(){const results=sqlite.prepare(statement).all(...parameters);return {results,success:true,meta:{changes:Number((sqlite.prepare('SELECT changes() AS n').get()!).n)}};},
    async first(){return this.execute().results[0]??null;},async all(){return this.execute();},async run(){return this.execute();},
  };},async batch(statements:{execute():unknown}[]){sqlite.exec('BEGIN');try{const result=statements.map(row=>row.execute());sqlite.exec('COMMIT');return result;}catch(error){sqlite.exec('ROLLBACK');throw error;}}};
  const d1=api as unknown as D1Database,repository=new D1WorkspaceRepository(d1);
  await repository.initialize(alice,state);await repository.initialize(bob,other);
  return {reader:new D1LearningReads(d1),repository,sql:undefined,objects,values,bucket,d1,close:async()=>sqlite.close()};
}
