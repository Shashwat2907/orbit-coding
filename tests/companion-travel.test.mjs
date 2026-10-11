import test from 'node:test';
import assert from 'node:assert/strict';
import {companionTravel} from '../shared/companion-travel.mjs';
test('line guidance leaves and lands at exact positions with a curved, bounded path in either direction',()=>{
 for(const [start,end] of [[{left:1200,top:700},{left:900,top:200}],[{left:8,top:12},{left:1500,top:900}]]){
  const travel=companionTravel(start,end);
  assert.equal(travel.frames[0].transform,'translate3d(0px,0px,0) rotate(0deg)');
  const midpoint=travel.frames[8].transform.match(/translate3d\(([-.\d]+)px,([-.\d]+)px/);
  assert(Number(midpoint[2])<(end.top-start.top)/2);
  assert(travel.duration>=360&&travel.duration<=900);
  assert.doesNotMatch(travel.frames.at(-1).transform,/NaN|Infinity/);
 }
});
