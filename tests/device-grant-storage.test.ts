import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FIREFOX_EXTENSION_ID,SAFARI_EXTENSION_ID} from '../shared/extension-identity.mjs';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {D1WorkspaceRepository} from '../lib/server/record-repository.ts';
import {PostgresWorkspaceRepository,ownedTransaction,type TransactionalSql} from '../lib/server/postgres-repository.ts';
import {alice,bob,learningStorage} from './fixtures/learning-storage.ts';

const missingOwner='00000000-0000-4000-8000-000000000003';
const expiresAt=Date.now()+86_400_000;
const savedGrants=[
  {id:'chrome-device',extensionId:'a'.repeat(32),expiresAt},
  {id:'firefox-device',extensionId:FIREFOX_EXTENSION_ID,expiresAt,extensionOrigin:'moz-extension://818cb364-7800-4b52-9133-252315ade7b2'},
  {id:'safari-device',extensionId:SAFARI_EXTENSION_ID,expiresAt,extensionOrigin:'safari-web-extension://b24ddc1c-4664-41a7-bdfb-cb2f31cecda6'},
];
const chrome=savedGrants[0],claims={device:chrome.id,extensionId:chrome.extensionId,expiresAt};
const malformed:unknown[]=[
  undefined,null,{},chrome,
  [null,'not a grant',42,[chrome],{}],
  [{...chrome,id:[chrome.id]}],[{...chrome,extensionId:[chrome.extensionId]}],
  [{...chrome,id:123}],[{...chrome,extensionId:true}],
  [{...chrome,expiresAt:String(expiresAt)}],[{...chrome,expiresAt:true}],
  [{...chrome,expiresAt:expiresAt+1},{...chrome,id:'different-device'}],
];
const at='2026-12-01T00:00:00.000Z';

for(const backend of ['postgres','d1'] as const){
  test(backend+' verifies only an exact stored grant and returns constant-sized results',async t=>{
    const state=initialWorkspace();
    state._extensionDevices=savedGrants;
    const fixture=await learningStorage(backend,state,initialWorkspace());
    try {
      const queries:{statement:string;bytes:number}[]=[];
      const record=(statement:string,rows:unknown[])=>queries.push({statement,bytes:Buffer.byteLength(JSON.stringify(rows))});
      const sql=fixture.sql,d1=fixture.d1;
      const tracked:TransactionalSql|undefined=sql&&{transaction:(run,context)=>sql.transaction(tx=>run({
        async query<T>(statement:string,parameters?:unknown[]){
          const result=await tx.query<T>(statement,parameters);
          record(statement,result.rows);
          return result;
        },
      }),context)};
      const repository=tracked?new PostgresWorkspaceRepository(tracked):new D1WorkspaceRepository({
        prepare(statement:string){
          return {bind(...parameters:unknown[]){
            return {async first<T>(){
              const row=await d1!.prepare(statement).bind(...parameters).first<T>();
              record(statement,row===null?[]:[row]);
              return row;
            }};
          }};
        },
      } as unknown as D1Database);
      const verificationBytes=()=>{
        const work=queries.splice(0).filter(({statement})=>!/^SET TRANSACTION|^SELECT set_config/.test(statement));
        assert.equal(work.length,1);
        assert.match(work[0].statement,/^SELECT\s+EXISTS\b/i);
        assert(work[0].bytes<1024);
        return work[0].bytes;
      };
      assert.equal(await repository.hasDeviceGrant(alice,claims),true);
      const coldBytes=verificationBytes();
      assert.equal(await repository.hasDeviceGrant(alice,claims),true);
      assert.equal(verificationBytes(),coldBytes);
      for(const {id,extensionId,expiresAt} of savedGrants.slice(1)){
        assert.equal(await repository.hasDeviceGrant(alice,{device:id,extensionId,expiresAt}),true);
        verificationBytes();
      }
      for(const owner of [bob,missingOwner]){
        assert.equal(await repository.hasDeviceGrant(owner,claims),false);
        verificationBytes();
      }
      assert.equal(await fixture.repository.readRevision(missingOwner),null);
      for(const wrong of [{device:'different-device'},{extensionId:'b'.repeat(32)},{expiresAt:expiresAt-1}]){
        assert.equal(await repository.hasDeviceGrant(alice,{...claims,...wrong}),false);
        verificationBytes();
      }

      const large=(await fixture.repository.load(alice))!;
      large.messages=Array.from({length:512},(_,i)=>({
        id:'history-'+i,role:'assistant',text:'synthetic history '.repeat(400),timestamp:at,
        conversationId:'general',intent:'hint',evidenceIds:[],
      }));
      assert(Buffer.byteLength(JSON.stringify(large.messages))>3_000_000);
      assert(await fixture.repository.commit(alice,large,large.revision));
      assert.equal(await repository.hasDeviceGrant(alice,claims),true);
      assert.equal(verificationBytes(),coldBytes);

      const writeGrants=async(grants:unknown)=>{
        if(sql){
          await ownedTransaction(sql,alice,tx=>tx.query(
            "UPDATE orbit_runtime.workspaces SET metadata=metadata-'_extensionDevices' || $2::jsonb WHERE owner=$1",
            [alice,JSON.stringify({_extensionDevices:grants})],
          ));
        }else{
          await d1!.prepare('UPDATE workspaces SET data=?,storage_version=1 WHERE owner=?')
            .bind(JSON.stringify({...large,_extensionDevices:grants}),alice).run();
        }
      };
      // A fresh authorization must observe each root update without a revision refresh or cache.
      for(const grants of malformed){
        await writeGrants(grants);
        assert.equal(await repository.hasDeviceGrant(alice,claims),false);
        verificationBytes();
      }
      if(d1){
        await d1.prepare('UPDATE workspaces SET data=? WHERE owner=?').bind('{"_extensionDevices": [',alice).run();
        assert.equal(await repository.hasDeviceGrant(alice,claims),false);
        verificationBytes();
      }
      await writeGrants(savedGrants);
      assert.equal(await repository.hasDeviceGrant(alice,claims),true);
      assert.equal(verificationBytes(),coldBytes);
      if(d1){
        assert.equal((await d1.prepare('SELECT storage_version FROM workspaces WHERE owner=?')
          .bind(alice).first<{storage_version:number}>())?.storage_version,1);
      }
      await writeGrants(savedGrants.slice(1));
      assert.equal(await repository.hasDeviceGrant(alice,claims),false);
      verificationBytes();
      t.diagnostic(backend+' grant projection returned '+coldBytes+' JSON bytes before and after adding more than 3 MB of history.');
    }finally{await fixture.close();}
  });
}
