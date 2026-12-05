import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readSpeechStream} from '../lib/server/speech-stream.ts';
import {speechRequest,speechCanStream} from '../lib/domain/speech-audio.mjs';
const frame=(value:unknown)=>'data: '+JSON.stringify(value)+'\r\n\r\n';
const audio={event_type:'step.delta',delta:{type:'audio',data:'AAAAAA=='}},done={event_type:'interaction.completed',interaction:{status:'completed'}};
test('stream requests keep the selected voice and API generation, with explicit raw PCM for current models',()=>{
 const current=speechRequest('gemini-3.8-flash-lite-tts','A hint.',{stream:true}) as {url:string;body:{stream:boolean;response_format:{mime_type:string;sample_rate:number};generation_config:{speech_config:unknown}}};assert.equal(current.body.stream,true);assert.deepEqual(current.body.response_format,{type:'audio',mime_type:'audio/l16',sample_rate:24000});assert.deepEqual(current.body.generation_config.speech_config,[{voice:'Sulafat'}]);
 assert.match(speechRequest('gemini-3.1-flash-tts-preview','A hint.',{stream:true}).url,/:streamGenerateContent\?alt=sse$/);assert.equal(speechCanStream('gemini-2.5-flash-preview-tts'),false);assert.throws(()=>speechRequest('gemini-2.5-flash-preview-tts','A hint.',{stream:true}));
});
test('provider parser accepts split SSE framing and forwards audio only, never text/thought/metadata',async()=>{
 const raw=frame({event_type:'step.delta',delta:{type:'thought',text:'private'}})+frame(audio)+frame(done),bytes=new TextEncoder().encode(raw),seen:string[]=[];
 await readSpeechStream(new Response(new ReadableStream({start(c){for(const b of bytes)c.enqueue(Uint8Array.of(b));c.close();}})),'gemini-3.8-flash-lite-tts',data=>seen.push(data));assert.deepEqual(seen,['AAAAAA==']);
 await readSpeechStream(new Response(frame(audio)+frame({event_type:'interaction.completed',interaction:{}})),'gemini-3.8-flash-lite-tts',()=>{});
 const legacy=frame({candidates:[{index:0,content:{parts:[{inlineData:{data:'AAAAAA==',mimeType:'audio/L16;codec=pcm;rate=24000'}}]},finishReason:'STOP'}]});await readSpeechStream(new Response(legacy),'gemini-3.1-flash-tts-preview',data=>seen.push(data));assert.equal(seen.length,2);
});
test('provider parser requires completion and valid PCM, refusing missing audio, partial samples and provider error bodies',async()=>{
 for(const body of [frame(audio),frame(done),frame({...audio,delta:{type:'audio',data:'AA=='}})+frame(done),frame({...audio,delta:{type:'audio',data:'AAAAAA==',mime_type:'audio/wav'}})+frame(done),frame({event_type:'error',error:{message:'private provider body'}}),'data: broken\n\n',frame(audio)+frame({event_type:'interaction.completed',interaction:{status:'incomplete'}})]){
  await assert.rejects(readSpeechStream(new Response(body),'gemini-3.8-flash-lite-tts',()=>{}),error=>!String(error).includes('private provider body'));
 }
});
