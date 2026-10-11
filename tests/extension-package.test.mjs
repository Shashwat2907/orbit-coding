import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {fileURLToPath} from 'node:url';
import {build} from 'vite';
import {extensionMinification,validateExtensionText} from '../scripts/extension-validation.mjs';

test('Chrome-compatible validation catches noncharacters that ordinary UTF-8 decoding accepts',()=>{
  for (const point of [0xFDD0,0xFDEF,0xFFFE,0xFFFF,0x1FFFE,0x10FFFF]) {
    const bytes=Buffer.from(String.fromCodePoint(point));
    assert.doesNotThrow(()=>new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    assert.throws(()=>validateExtensionText(bytes,'guide.js'),/Chromium rejects literal U\+/);
  }
  assert.throws(()=>validateExtensionText(Buffer.from([0xC0,0xAF])),/malformed UTF-8/);
  assert.throws(()=>validateExtensionText(Buffer.from([0xED,0xA0,0x80])),/malformed UTF-8/);
  assert.equal(validateExtensionText(Buffer.from('π ≤ 1 · Orby 🤖 \uE000')),'π ≤ 1 · Orby 🤖 \uE000');
});

test('actual extension bundling keeps KaTeX loadable and preserves Unicode math rendering',async()=>{
  const directory=mkdtempSync(join(tmpdir(),'orbit-encoding-'));
  try {
    await build({configFile:false,logLevel:'silent',build:{
      outDir:directory,emptyOutDir:false,copyPublicDir:false,
      lib:{entry:fileURLToPath(new URL('../shared/learning-response.mjs',import.meta.url)),
        name:'OrbitMath',formats:['iife'],fileName:()=> 'math.js'},
      ...extensionMinification,sourcemap:false,
    }});
    const code=validateExtensionText(readFileSync(join(directory,'math.js')),'math.js');
    const context={};runInNewContext(code,context,{timeout:5000});
    const html=context.OrbitMath.responseHTML('Keep $k \\le 1$.\n\n$$\\sum_{i=1}^{n} i$$\n\nUnicode: π 🤖');
    assert.equal((html.match(/class="katex"/g)||[]).length,2);
    assert.match(html,/Unicode: π 🤖/);
    assert.doesNotMatch(html,/math-unavailable/);
  } finally {rmSync(directory,{recursive:true,force:true});}
});
