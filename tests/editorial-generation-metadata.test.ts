import {test} from 'node:test';
import assert from 'node:assert/strict';
import {providerGenerationMetadata,appendEditorialGeneration,generationOutcomeLabel} from '../lib/domain/editorial-generation.ts';
import type {Attempt,EditorialGeneration} from '../lib/domain/types';

test('provider metadata keeps reported zero counts and rejects malformed values without retaining response bodies',()=>{
 const result=providerGenerationMetadata({modelVersion:'gemini-version',responseId:'response-id',apiKey:'do-not-store',candidates:[{text:'private source'}],usageMetadata:{promptTokenCount:0,candidatesTokenCount:25,thoughtsTokenCount:5,cachedContentTokenCount:0,toolUsePromptTokenCount:3,totalTokenCount:33,untrusted:'secret'}});
 assert.deepEqual(result,{modelVersion:'gemini-version',responseId:'response-id',usage:{inputTokens:0,outputTokens:25,thinkingTokens:5,cachedTokens:0,toolTokens:3,totalTokens:33}});assert(!JSON.stringify(result).includes('secret'));assert(!JSON.stringify(result).includes('private'));
 assert.deepEqual(providerGenerationMetadata({modelVersion:'line\nbreak',responseId:'<script>',usageMetadata:{promptTokenCount:-1,candidatesTokenCount:'42',thoughtsTokenCount:1.5,totalTokenCount:Infinity}}),{});
 assert.deepEqual(providerGenerationMetadata({}),{});assert.deepEqual(providerGenerationMetadata(null),{});
});
test('receipt history is bounded and preserves the published draft receipt independently',()=>{
 const a={id:'a',editorialGenerations:[]} as unknown as Attempt;
 const receipt=(i:number):EditorialGeneration=>({id:String(i),source:'gemini',startedAt:'2026-10-20T00:00:00Z',outcome:'published'});
 const published=receipt(0);a.review={generation:published} as Attempt['review'];
 for(let i=0;i<15;i++)appendEditorialGeneration(a,receipt(i));
 assert.equal(a.editorialGenerations!.length,12);assert.equal(a.editorialGenerations![0].id,'3');assert.equal(a.review?.generation?.id,'0');
 assert.match(generationOutcomeLabel('requesting'),/not recorded/);assert.match(generationOutcomeLabel('rejected'),/rejected/);
});
