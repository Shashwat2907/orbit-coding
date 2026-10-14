import {test} from 'node:test';
import assert from 'node:assert/strict';
import {editBetween,applyEdit,replayFrames,activeMilliseconds,mergeIntervals,replayCoverage} from '../shared/replay.mjs';
test('editor changes replay insertion, deletion, repeated text and Unicode exactly',()=>{for(const [a,b] of [['abc','abc'],['aaaa','aa'],['','int main() {}'],['int f(){return 1;}','int f(){return 2;}'],['🪐 hello','🪐 world'],['a\nb\na','a\na']])assert.equal(applyEdit(a,editBetween(a,b,0)),b);});
test('missing editor events invalidate the state until a full checkpoint arrives',()=>{const frames=replayFrames([{sequence:0,kind:'checkpoint',payload:{code:'a'}},{sequence:2,kind:'focus',payload:{}},{sequence:3,kind:'edit',payload:editBetween('a','b',2)},{sequence:4,kind:'checkpoint',payload:{code:'c'}}]);assert.equal(frames[1].gap,true);assert.equal(frames[2].code,null);assert.equal(frames[3].code,'c');assert.equal(frames[3].gap,false);});
test('out-of-order delivery is reconstructed using sequence and baseline identity',()=>{const frames=replayFrames([{sequence:1,kind:'edit',payload:editBetween('a','ab',0)},{sequence:0,kind:'checkpoint',payload:{code:'a'}}]);assert.equal(frames[1].code,'ab');});
test('activity merges duplicate devices, clips midnight and caps a single pulse',()=>{const events=[{occurredAt:'2026-10-10T08:00:05Z',activeMs:5000},{occurredAt:'2026-10-10T08:00:07Z',activeMs:5000},{occurredAt:'2026-10-10T08:00:07Z',activeMs:5000}];assert.equal(activeMilliseconds(events),7000);assert.equal(activeMilliseconds(events,Date.parse('2026-10-10T08:00:04Z'),Date.parse('2026-10-10T08:00:06Z')),2000);assert.equal(activeMilliseconds([{occurredAt:'2026-10-10T08:00:05Z',activeMs:999999}]),5000);});

test('persisted activity intervals stay compact and idempotent across repeated and overlapping batches',()=>{
 const first=mergeIntervals([[1000,6000],[3000,8000]]);assert.deepEqual(first,[[1000,8000]]);
 assert.deepEqual(mergeIntervals([...first,[1000,6000],[8000,9000],[11000,12000]]),[[1000,9000],[11000,12000]]);
});

test('timing-only periods and a single source snapshot are not presented as playable code changes',()=>{
 const timing=replayCoverage([{sequence:0,kind:'focus',payload:{}}]);assert.equal(timing.timingOnly,true);assert.equal(timing.canPlay,false);
 const single=replayCoverage([{sequence:0,kind:'checkpoint',payload:{code:'x'}},{sequence:1,kind:'focus',payload:{}}]);assert.equal(single.sourceStates,1);assert.equal(single.canPlay,false);
 const changed=replayCoverage([{sequence:0,kind:'checkpoint',payload:{code:'x'}},{sequence:1,kind:'edit',payload:editBetween('x','xy',0)}]);assert.equal(changed.sourceStates,2);assert.equal(changed.canPlay,true);assert.equal(changed.frames[1].code,'xy');
});

test('missing checkpoints are distinguished from timing-only capture and resume at a valid source checkpoint',()=>{
 const gap=replayCoverage([{sequence:1,kind:'edit',payload:editBetween('x','xy',0)},{sequence:2,kind:'checkpoint',payload:{code:'recovered'}}]);assert.equal(gap.timingOnly,false);assert.equal(gap.frames[0].gap,true);assert.equal(gap.frames[0].code,null);assert.equal(gap.frames[1].code,'recovered');assert.equal(gap.sourceStates,1);
});
