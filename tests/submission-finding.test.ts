import test from 'node:test';
import assert from 'node:assert/strict';
import {finding,findingResponseSchema} from '../lib/domain/submission-finding.ts';
test('analysis requires one actionable evidence finding; array and incomplete replies stay rejected',()=>{
 const valid={title:'Boundary guard changed',body:'The second attempt adds a guard.',uncertainty:'Constraints are unavailable.',action:'Trace k=0 and k=1.',kind:'focus'};
 assert.deepEqual(finding.parse(valid),valid);
 assert.throws(()=>finding.parse([valid]));assert.throws(()=>finding.parse({...valid,action:''}));
 assert.equal(findingResponseSchema.type,'OBJECT');assert.deepEqual(findingResponseSchema.required,Object.keys(valid));
});
