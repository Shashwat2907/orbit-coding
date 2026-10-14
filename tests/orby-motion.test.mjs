import {test} from 'node:test';
import assert from 'node:assert/strict';
import {orbyMotion} from '../shared/orby-motion.mjs';
import {orbyStates} from '../shared/orby-character.mjs';
test('every character state has finite bounded motion even after long sessions',()=>{
 for(const state of orbyStates)for(const time of [0,5.7,10000,360000])for(const value of Object.values(orbyMotion(state,time,{x:1,y:-1})))assert(Number.isFinite(value)&&Math.abs(value)<4);
});
test('reduced-motion poses stay still regardless of time and pointer movement',()=>{
 for(const state of orbyStates)assert.deepEqual(orbyMotion(state,0,{reduced:true,x:-1}),orbyMotion(state,500,{reduced:true,x:1}));
});
test('greeting is an articulated wave and thinking is visually distinct from rest',()=>{
 assert.notEqual(orbyMotion('greeting',0).right,orbyMotion('greeting',.2).right);assert(orbyMotion('thinking',1).eye>orbyMotion('resting',1).eye);assert.notEqual(orbyMotion('thinking',1).turn,orbyMotion('thinking',2).turn);
});
test('speaking mouth follows measured energy and settles during silent audio',()=>{
 assert.equal(orbyMotion('speaking',0,{level:0}).mouth,orbyMotion('speaking',42,{level:0}).mouth);
 assert(orbyMotion('speaking',1,{level:.8}).mouth>orbyMotion('speaking',1,{level:0}).mouth);
 assert.equal(orbyMotion('speaking',1,{level:Infinity}).mouth,orbyMotion('speaking',1,{level:0}).mouth);
 assert.deepEqual(orbyMotion('speaking',1,{reduced:true,level:0}),orbyMotion('speaking',2,{reduced:true,level:1}));
});
