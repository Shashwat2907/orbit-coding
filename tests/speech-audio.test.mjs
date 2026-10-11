import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseSpeechModel,speechRequest,speechAudio} from '../lib/domain/speech-audio.mjs';
test('account availability selects a free-tier eligible speech model, never Pro',()=>{
 assert.equal(chooseSpeechModel([{name:'models/gemini-2.5-flash-preview-tts'},{name:'models/gemini-3.8-flash-lite-tts'}]),'gemini-3.8-flash-lite-tts');
 assert.throws(()=>chooseSpeechModel([{name:'models/gemini-2.5-pro-preview-tts'}]),/unavailable/);
 assert.throws(()=>speechRequest('gemini-2.5-pro-preview-tts','Hello'),/Unsupported/);
});
test('current API separates verbatim transcript from delivery; preview API uses its own format',()=>{
 const current=speechRequest('gemini-3.8-flash-lite-tts','A question?');assert.match(current.url,/interactions$/);assert.equal(current.body.input[0].content[0].text,'A question?');assert.match(current.body.input[0].content[0].annotations[0].style,/Conversational/);assert.deepEqual(current.body.generation_config.speech_config,[{voice:'Sulafat'}]);
 const legacy=speechRequest('gemini-2.5-flash-preview-tts','Hello');assert.match(legacy.url,/:generateContent$/);assert.deepEqual(legacy.body.generationConfig.responseModalities,['AUDIO']);
});
test('preview PCM becomes a valid WAV and current WAV is not wrapped twice',()=>{
 const pcm=new Uint8Array([0,0,0xff,0x7f,0,0x80,0,0]),result=speechAudio({candidates:[{content:{parts:[{inlineData:{mimeType:'audio/L16;codec=pcm;rate=24000',data:btoa(String.fromCharCode(...pcm))}}]}}]});
 const wav=Uint8Array.from(atob(result.data),c=>c.charCodeAt(0)),v=new DataView(wav.buffer);assert.equal(new TextDecoder().decode(wav.slice(0,4)),'RIFF');assert.equal(v.getUint32(24,true),24000);assert.equal(v.getUint32(40,true),8);assert.deepEqual(wav.slice(44),pcm);
 assert.deepEqual(speechAudio({steps:[{type:'model_output',content:[{type:'audio',mime_type:'audio/wav',data:result.data}]}]}),result);
});
test('missing, malformed and unsupported provider audio fails before playback',()=>{
 for(const part of [{mimeType:'text/plain',data:'AAAA'},{mimeType:'audio/wav',data:'AAAA'},{mimeType:'audio/L16;rate=48000',data:'AAAA'},{mimeType:'audio/L16',data:'A'}])assert.throws(()=>speechAudio({candidates:[{content:{parts:[{inlineData:part}]}}]}));
 assert.throws(()=>speechAudio({}),/no usable/);
});
