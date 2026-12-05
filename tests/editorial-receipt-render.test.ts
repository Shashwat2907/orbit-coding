import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';
import {moduleAt} from './fixtures/module-at.ts';
import {generationOutcomeLabel} from '../lib/domain/editorial-generation.ts';
import type {Attempt} from '../lib/domain/types';
const {default:Details}=moduleAt<typeof import('../components/EditorialGenerationDetails')>('components/EditorialGenerationDetails.tsx',{'react/jsx-runtime':await import('react/jsx-runtime'),'@/lib/domain/editorial-generation':{generationOutcomeLabel}});
const render=(attempt:Attempt)=>renderToStaticMarkup(createElement(Details,{attempt}));
test('older editorial display does not infer the configured model or fabricate zero tokens',()=>{
 const html=render({review:{generatedAt:'2026-10-20T00:00:00Z'}} as Attempt);
 assert.match(html,/Not recorded for this older draft/);assert.match(html,/current connection settings cannot establish/);assert(!html.includes('Total tokens'));assert(!html.includes('gemini-'));
});
test('receipt display distinguishes reported zero, unreported usage and a prewritten reference',()=>{
 const receipt={id:'receipt',source:'gemini',outcome:'published',model:'gemini-fixture',modelVersion:'returned-model',startedAt:'2026-10-20T00:00:00Z',usage:{inputTokens:0,totalTokens:42}} as const;
 const html=render({review:{generatedAt:receipt.startedAt,generation:receipt},editorialGenerations:[receipt]} as Attempt);
 assert.match(html,/Google Gemini API/);assert.match(html,/Total tokens/);assert.match(html,/>42</);assert.match(html,/>0</);assert.match(html,/returned-model/);
 const unknown=render({editorialGenerations:[{...receipt,usage:undefined,outcome:'failed'}]} as Attempt);assert.match(unknown,/unknown, not zero/);
 const local=render({review:{generatedAt:receipt.startedAt,referenceSource:'https://leetcode.com/problems/local/'}} as Attempt);assert.match(local,/Prewritten local reference/);assert.match(local,/did not require a Gemini request/);
});
