import test from 'node:test';
import assert from 'node:assert/strict';
import {responseHTML,spokenResponse,revealResponse} from '../shared/learning-response.mjs';
test('headings, lists, code and four math delimiters render without raw LaTeX',()=>{
 const html=responseHTML('### Invariant\n\n1. Keep $k \\le 1$.\n2. Use \\(n^2\\).\n\n$$\\sum_{i=1}^{n} i$$\n\n\\[x \\ge 0\\]\n\n```cpp\nif (x < 3) return "$literal$";\n```');
 assert.match(html,/<h3>Invariant<\/h3>/);assert.match(html,/<ol start="1">/);assert.equal((html.match(/class="katex"/g)||[]).length,4);assert.match(html,/return &quot;\$literal\$&quot;/);assert.match(html,/MathML/);
});
test('HTML, unsafe links and trusted KaTeX commands cannot inject active content',()=>{
 const html=responseHTML('<img src=x onerror=alert(1)>\n\n[bad](javascript:alert(1)) [safe](https://example.com)\n\n$\\href{javascript:alert(1)}{x}$');
 assert.doesNotMatch(html,/<img|onerror="|href="javascript:|<script/);assert.match(html,/&lt;img/);assert.match(html,/rel="noopener noreferrer"/);
});
test('invalid/oversized math remains readable and macros cannot leak across messages',()=>{
 assert.match(responseHTML('$\\brokencommand{a}$'),/math-unavailable/);
 assert.match(responseHTML('$'+'x'.repeat(3000)+'$'),/x{3000}/);
 responseHTML('$\\gdef\\orbitmacro{x}$');assert.match(responseHTML('$\\orbitmacro$'),/math-unavailable/);
});
test('text inside inline code is not interpreted as math and marker collision is harmless',()=>{
 assert.doesNotMatch(responseHTML('`$k \\le 1$`'),/class="katex"/);
 assert.match(responseHTML('\uE000ORBIT0\uE001 <script>bad</script> $x$'),/&lt;script&gt;/);
});
test('spoken replies strip formatting and reduced motion does not mutate the answer',()=>{
 assert.match(spokenResponse('### Check $k \\le 1$ at [line:3]'),/less than or equal to 1.*line 3/);
 let touched=false;revealResponse({get animate(){touched=true;}},{reduced:true});assert.equal(touched,false);
});
test('tilde fences and truncated fenced code preserve dollar signs literally',()=>{
 for(const input of ['~~~cpp\nreturn "$literal$";\n~~~','```cpp\nreturn "$literal$";']){const html=responseHTML(input);assert.match(html,/&quot;\$literal\$&quot;/);assert.doesNotMatch(html,/class="katex"|ORBIT/);}
});
test('spoken phrasing retains pauses and pronounces code and math without reciting markup',()=>{
 const text=spokenResponse('## One idea\n\nUse C++ and $k \\le 1$.\n\n1. The bound is O(n).\n2. See [line:4].\n\n~~~cpp\nreturn value;\n~~~');assert.match(text,/One idea\.\n\nUse C plus plus/);assert.match(text,/less than or equal to 1/);assert.match(text,/linear time/);assert.doesNotMatch(text,/~~~|1\. The/);assert.match(text,/code example is in your transcript/);
});
test('spoken long replies end at a phrase boundary with a written-reply handoff',()=>{
 const text=spokenResponse('Check the bound carefully. '.repeat(300));assert(text.length<4000);assert.match(text,/The rest is in your written reply\.$/);
});

test('workspace responses can open a journal while external and unsafe destinations keep their existing behavior',()=>{
 const reply='[Journal](/?view=tracker&kind=problem&record=problem%201) [Other](/settings) [Invalid](//example.invalid)';
 assert.doesNotMatch(responseHTML(reply),/<a /);
 const html=responseHTML(reply,{journalLinks:true});
 assert.match(html,/href="\/\?view=tracker&amp;kind=problem&amp;record=problem%201" target="_blank" rel="noopener noreferrer"/);
 assert.equal(html.match(/<a /g)?.length,1);
});
