import test from 'node:test';
import assert from 'node:assert/strict';
import {aiAvailable,useAi,mergeAiUsage} from '../lib/domain/ai-budget.mjs';
const date='2026-10-11';
test('old exhausted shared usage is preserved while voice and coaching get separate guards',()=>{
 const old={date,count:40},speech=useAi(old,'speech',date);assert.equal(speech.count,41);assert.equal(speech.legacy,40);assert.equal(speech.operations.speech,1);assert.equal(speech.operations.coaching,0);assert(aiAvailable(speech,'coaching',date));
});
test('speech and analysis cannot starve interactive coaching; their own caps still apply',()=>{
 let usage={date,count:0};for(let i=0;i<80;i++)usage=useAi(usage,'speech',date);for(let i=0;i<30;i++)usage=useAi(usage,'analysis',date);assert(aiAvailable(usage,'coaching',date));assert(aiAvailable(usage,'transcription',date));assert.throws(()=>useAi(usage,'speech',date),/allowance/);assert.throws(()=>useAi(usage,'analysis',date),/allowance/);
});
test('daily reset removes prior usage from guards without changing its original object',()=>{
 const old={date,count:40};const next=useAi(old,'coaching','2026-10-12');assert.equal(next.count,1);assert.equal(next.legacy,0);assert.equal(old.count,40);
});
test('concurrent speech and coaching observations merge operation deltas once',()=>{
 const base={date,count:40},current=useAi(base,'speech',date),observed=useAi(base,'coaching',date),merged=mergeAiUsage(base,observed,current);assert.equal(merged.count,42);assert.equal(merged.operations.speech,1);assert.equal(merged.operations.coaching,1);assert.equal(merged.legacy,40);
});
test('a late reply from yesterday cannot overwrite today’s usage',()=>{
 const base={date,count:3},observed={date,count:4},current=useAi(base,'speech','2026-10-12');assert.deepEqual(mergeAiUsage(base,observed,current),current);
});
