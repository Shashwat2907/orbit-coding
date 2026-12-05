import {test} from 'node:test';
import assert from 'node:assert/strict';
import {workerStorage,workerState} from './fixtures/worker-storage.ts';
import {alice} from './fixtures/learning-storage.ts';
import {PostgresWorkspaceRepository,type TransactionalSql} from '../lib/server/postgres-repository.ts';
import {learningStorage} from './fixtures/learning-storage.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';

test('sixty idle background passes reuse one revision-checked history snapshot and do not write progress',async t=>{
  const state=workerState(false);state.jobs=[];
  state.messages=Array.from({length:500},(_,i)=>({id:'history-'+i,role:'assistant',
    text:'synthetic-history '.repeat(400),timestamp:new Date().toISOString(),conversationId:'general',intent:'hint',evidenceIds:[]}));
  for(const c of state.connections){c.lastSync=new Date().toISOString();c.nextSync=new Date(Date.now()+3600000).toISOString();}
  const f=await workerStorage(state);
  try {
    const original=f.sql!.transaction.bind(f.sql!);let reads=0,recordBytes=0;
    f.sql!.transaction=(async(run:Parameters<TransactionalSql['transaction']>[0])=>original(tx=>run({
      query:async<R>(sql:string,parameters?:unknown[])=>{
        const result=await tx.query<R>(sql,parameters);
        if(sql.startsWith('SELECT kind,id,position,version,data')){reads++;recordBytes+=Buffer.byteLength(JSON.stringify(result.rows));}
        return result;
      },
    }))) as TransactionalSql['transaction'];
    for(let i=0;i<60;i++) {
      const result=await f.sync.synchronize(alice);assert.equal(result.running,false);
      if(!result.running)assert.equal(result.changed,false);
    }
    assert.equal(reads,1);assert(recordBytes>3_000_000);assert.equal(await f.repository.readRevision(alice),1);
    t.diagnostic(JSON.stringify({idlePasses:60,fullHistoryReads:reads,historyReturnedJsonBytes:recordBytes}));
    assert.equal(f.providers.length,0);assert.equal(f.requests.length,0);
  }finally{await f.close();}
});

test('a change after the revision check retries the merge and preserves both edits',async()=>{
  const f=await workerStorage();
  try {
    const base=await f.store.load(alice),observed=structuredClone(base);
    observed.problems[0].notes='Saved by background work';
    const other=new PostgresWorkspaceRepository(f.sql!);
    const original=f.repository.readRevision.bind(f.repository);let raced=false;
    f.repository.readRevision=async owner=>{
      const revision=await original(owner);
      if(!raced){raced=true;const current=(await other.load(owner))!;current.problems[0].editorialEdits!.submission.text='Concurrent user edit';assert(await other.commit(owner,current,current.revision));}
      return revision;
    };
    const saved=await f.sync.persistObservation(alice,base,observed,'Background merge fixture');
    assert(raced);assert.equal(saved.revision,3);
    assert.equal(saved.problems[0].notes,'Saved by background work');
    assert.equal(saved.problems[0].editorialEdits!.submission.text,'Concurrent user edit');
    const reopened=(await other.load(alice))!;
    assert.equal(reopened.problems[0].notes,saved.problems[0].notes);
    assert.equal(reopened.problems[0].editorialEdits!.submission.text,'Concurrent user edit');
  }finally{await f.close();}
});

test('active cross-process edits transfer deltas instead of downloading large history after every revision',async t=>{
  const state=initialWorkspace();
  state.messages=Array.from({length:500},(_,i)=>({id:'large-history-'+i,role:'assistant',text:'synthetic-history '.repeat(400),timestamp:'2026-11-01T08:00:00Z',conversationId:'general',intent:'hint',evidenceIds:[]}));
  const f=await learningStorage('postgres',state,initialWorkspace());
  try{
    let fullReads=0,deltaReads=0,coldBytes=0,activeBytes=0,manifestUploadBytes=0,deltaRows=0,phase='cold';
    const tracked:TransactionalSql={transaction:run=>f.sql!.transaction(tx=>run({query:async<R>(sql:string,parameters?:unknown[])=>{
      const result=await tx.query<R>(sql,parameters),bytes=Buffer.byteLength(JSON.stringify(result.rows));
      if(phase==='cold')coldBytes+=bytes;else activeBytes+=bytes;
      if(sql.startsWith('SELECT kind,id,position,version,data'))fullReads++;
      if(sql.startsWith('WITH known AS')){deltaReads++;deltaRows+=result.rows.length;manifestUploadBytes+=Buffer.byteLength(String(parameters?.[1]));}
      return result;
    }}))};
    const reader=new PostgresWorkspaceRepository(tracked),writer=f.repository;
    assert.equal((await reader.load(alice))!.messages.length,500);phase='active';
    for(let i=0;i<30;i++){
      const current=(await writer.load(alice))!;current.chatTitles={general:'Conversation '+i};
      // Represent each new capture as one small immutable attempt, not another
      // copy of old history. Metadata and every prior record must survive.
      current.attempts.push({id:'capture-'+i,provider:'leetcode',providerId:String(i),problemUrl:'https://leetcode.com/problems/two-sum/',title:'Two Sum',verdict:'Accepted',timestamp:'2026-11-01T08:00:00Z',language:'cpp',assistance:'Unknown'});
      assert(await writer.commit(alice,current,current.revision));
      const updated=(await reader.load(alice))!;
      assert.equal(updated.attempts.length,i+1);assert.equal(updated.chatTitles?.general,'Conversation '+i);
      assert.equal(updated.messages[499].text,state.messages[499].text);
    }
    assert.equal(fullReads,1);assert.equal(deltaReads,30);assert.equal(deltaRows,30);
    assert(coldBytes>3_000_000);assert(activeBytes<100_000,'Thirty active revisions must not return the large history again.');
    const activeWindowBytes=activeBytes;
    const reorder=(await writer.load(alice))!;reorder.messages.reverse();assert(await writer.commit(alice,reorder,reorder.revision));
    const beforeReorderBytes=activeBytes,ordered=(await reader.load(alice))!,reorderBytes=activeBytes-beforeReorderBytes;
    assert.equal(ordered.messages[0].id,'large-history-499');assert.equal(ordered.messages[0].text,state.messages[499].text);
    assert(reorderBytes<150_000,'Reordering must return positions and stamps without unchanged message bodies.');
    const cold=new PostgresWorkspaceRepository(tracked);assert.equal((await cold.load(alice))!.attempts.length,30);assert.equal(fullReads,2);
    t.diagnostic(JSON.stringify({captures:30,coldReadReturnedJsonBytes:coldBytes,activeReadsReturnedJsonBytes:activeWindowBytes,reorderedRecords:500,reorderReturnedJsonBytes:reorderBytes,deltaRows,manifestUploadJsonBytes:manifestUploadBytes,coldRestartFullReads:1}));
  }finally{await f.close();}
});
