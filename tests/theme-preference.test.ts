import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isThemeOnlyUpdate,saveThemePreference} from '../lib/server/theme-preference.ts';

class Conflict extends Error {}
const initial=()=>({revision:12,settings:{theme:'light' as 'light'|'dark',reminders:true},attempts:['accepted']});
test('theme saving uses current revision and preserves concurrent learning records',async()=>{
  let current=initial(),calls=0;
  const result=await saveThemePreference('dark',{
    load:async()=>structuredClone(current),
    save:async(state,revision)=>{
      calls++;
      if(calls===1){current={...current,revision:13,attempts:[...current.attempts,'revision']};throw new Conflict();}
      assert.equal(revision,13);current={...state,revision:14};return current;
    },isConflict:error=>error instanceof Conflict,
  });
  assert.equal(result.settings.theme,'dark');
  assert.equal(result.settings.reminders,true);
  assert.deepEqual(result.attempts,['accepted','revision']);
});
test('retries are bounded and unrelated failures are not retried',async()=>{
  let calls=0;
  const store={load:async()=>initial(),save:async()=>{calls++;throw new Conflict();},isConflict:(error:unknown)=>error instanceof Conflict};
  await assert.rejects(saveThemePreference('dark',store),Conflict);assert.equal(calls,3);
  calls=0;store.save=async()=>{calls++;throw new Error('Database unavailable');};
  await assert.rejects(saveThemePreference('dark',store),/Database unavailable/);assert.equal(calls,1);
});
test('mixed settings and setup changes keep their snapshot conflict checks',()=>{
  assert.equal(isThemeOnlyUpdate({theme:'dark'}),true);
  assert.equal(isThemeOnlyUpdate({theme:'dark',reminders:false}),false);
  assert.equal(isThemeOnlyUpdate({theme:'dark'},false),false);
  assert.equal(isThemeOnlyUpdate({}),false);
});
