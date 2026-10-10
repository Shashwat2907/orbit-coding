import {test} from 'node:test';
import assert from 'node:assert/strict';
import {editorContext} from '../lib/domain/editor-context.ts';
test('long source context retains the caret neighbourhood with original line numbers',()=>{
 const code=Array.from({length:200},(_,i)=>'// body '+(i+1)+' '.repeat(40)).join('\n'),result=editorContext({code,line:160},800);
 assert(result.includes('160: // body 160'));assert(!result.includes('1: // body 1\n'));assert(result.includes('remaining source omitted'));assert(result.length<1000);
});
test('visible-only context never asserts a complete numbered source',()=>{
 assert(editorContext({visibleCode:'return total;',line:190}).includes('original line numbers may be unavailable'));assert.equal(editorContext({}),'Editor source unavailable.');
});
