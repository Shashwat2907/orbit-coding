import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolveCommand} from '../lib/domain/command-intent.ts';
import {chooseGeminiModel} from '../lib/domain/gemini-model.ts';
test('saved exact names win even when they look like coaching questions',()=>{assert.equal(resolveCommand('How many numbers are smaller',true,1,'ready'),'find');assert.equal(resolveCommand('why does this overflow?',false,2,'ready'),'ask');});
test('only a successful empty search routes unknown text to coaching',()=>{assert.equal(resolveCommand('sliding window',false,0,'pending'),'find');assert.equal(resolveCommand('sliding window',false,0,'failed'),'find');assert.equal(resolveCommand('sliding window',false,0,'ready'),'ask');assert.equal(resolveCommand('/find sliding window',false,0,'ready'),'find');});
test('model selection uses only available text-capable Lite models and respects explicit configuration',()=>{const models=[{name:'models/gemini-3.5-flash-lite',supportedGenerationMethods:['embedContent']},{name:'models/gemini-2.5-flash-lite',supportedGenerationMethods:['generateContent']}];assert.equal(chooseGeminiModel(models),'gemini-2.5-flash-lite');assert.throws(()=>chooseGeminiModel(models,'gemini-3.5-flash-lite'),/unavailable/);assert.throws(()=>chooseGeminiModel([]),/No supported/);});
