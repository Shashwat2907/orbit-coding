import test from 'node:test';
import assert from 'node:assert/strict';
import {voiceFeedback} from '../shared/voice-feedback.mjs';
function fixture(){const bars=Array.from({length:7},()=>({style:{}})),events=[],wave={querySelectorAll:()=>bars};const character={dispatchEvent:e=>events.push(e.detail)};return {bars,events,host:{querySelectorAll:selector=>selector.includes('wave')?[wave]:[character]}};}
test('audio envelopes update bars directly and reach the shared character renderer',()=>{
 const f=fixture();voiceFeedback(f.host,'speaking',.7,{reduced:false});assert.equal(f.events.at(-1),.7);assert.match(f.bars[3].style.transform,/scaleY\(1\)/);voiceFeedback(f.host,'speaking',0,{reduced:false});assert.equal(f.bars[3].style.transform,'scaleY(0.14)');assert.equal(f.events.at(-1),0);
});
test('ending and reduced motion reset character amplitude and retain a static indicator',()=>{const f=fixture();voiceFeedback(f.host,'listening',1,{reduced:true});assert.equal(f.bars[3].style.transform,'scaleY(0.45)');assert.equal(f.events.at(-1),0);voiceFeedback(f.host,'idle',1,{reduced:false});assert.equal(f.bars[3].style.transform,'scaleY(0.14)');assert.equal(f.bars[3].style.opacity,'0.35');assert.equal(f.events.at(-1),0);});
test('bad levels and not-yet-mounted surfaces are safe',()=>{voiceFeedback(null,'listening',1);const f=fixture();voiceFeedback(f.host,'speaking',NaN,{reduced:false});assert.equal(f.bars[3].style.transform,'scaleY(0.14)');assert.equal(f.events.at(-1),0);});
