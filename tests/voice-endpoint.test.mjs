import test from 'node:test';
import assert from 'node:assert/strict';
import {voiceEndpoint} from '../shared/voice-endpoint.mjs';
function fixture(noise=0){const detector=voiceEndpoint();let now=0,result;return {run(rms,ms){for(let n=0;n<ms;n+=40){result=detector.sample(rms,now);now+=40;}return result;},ready(){this.run(noise,320);}};}
test('a quiet question ends after a pause without requiring a native transcript',()=>{const f=fixture();f.ready();assert.equal(f.run(.004,400).end,false);assert.equal(f.run(0,1120).end,false);assert.equal(f.run(0,160).end,true);});
test('steady microphone noise is calibrated and does not become a question',()=>{const f=fixture(.006);f.ready();assert.equal(f.run(.006,5000).end,false);f.run(.04,600);assert.equal(f.run(.006,1280).end,true);});
test('separate short clicks cannot accumulate into speech',()=>{const f=fixture();f.ready();for(let n=0;n<12;n++){f.run(.08,40);assert.equal(f.run(0,160).end,false);}assert.equal(f.run(0,2000).end,false);});
test('a breath pause or renewed speech postpones automatic send',()=>{const f=fixture(.001);f.ready();f.run(.02,600);assert.equal(f.run(.001,800).end,false);f.run(.02,400);assert.equal(f.run(.001,1120).end,false);assert.equal(f.run(.001,160).end,true);});
test('the background floor adapts after speech rather than freezing',()=>{const f=fixture(.001);f.ready();f.run(.02,600);assert.equal(f.run(.002,2000).end,true);});
test('one delayed sample does not turn an audio click into sustained speech',()=>{const d=voiceEndpoint({warmupMs:0});d.sample(0,0);d.sample(.08,5000);assert.equal(d.sample(0,10000).end,false);});
