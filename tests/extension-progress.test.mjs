import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';

test('the installed relay turns a capture notification into a same-origin refresh hint without sending record data',async()=>{
 let listener;const posts=[],window={postMessage:(...args)=>posts.push(args)};
 const source=await readFile(new URL('../extension/relay.js',import.meta.url),'utf8');
 vm.runInNewContext(source,{chrome:{runtime:{getManifest:()=>({content_scripts:[{js:['relay.js'],matches:['http://localhost:5173/*']}]}),onMessage:{addListener:fn=>{listener=fn;}}}},window,location:{origin:'http://localhost:5173'}});
 let reply;listener({type:'workspace-updated',payload:{code:'must never forward'}},{},value=>{reply=value;});
 assert.equal(reply.ok,true);assert.deepEqual(JSON.parse(JSON.stringify(posts)),[[{channel:'orbit-extension',type:'capture-committed'},'http://localhost:5173']]);
});

test('the actual workspace handler refreshes on a capture hint and rejects other origins/windows',async()=>{
 const source=await readFile(new URL('../components/WorkspaceApp.tsx',import.meta.url),'utf8');
 const handler=source.match(/const handler=async\(e:MessageEvent\)=>\{(.*?)\};window.addEventListener\('message',handler\)/s)?.[1];assert.ok(handler);
 let reads=0;const window={},context=vm.createContext({window,location:{origin:'http://localhost:5173'},reload:async()=>{reads++;}});
 vm.runInContext(ts.transpileModule('const handler=async(e:MessageEvent)=>{'+handler+'};',{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText,context);
 const receive=vm.runInContext('handler',context),data={channel:'orbit-extension',type:'capture-committed'};
 await receive({source:window,origin:'http://localhost:5173',data});assert.equal(reads,1);
 await receive({source:{},origin:'http://localhost:5173',data});await receive({source:window,origin:'https://other.invalid',data});assert.equal(reads,1);
});

test('returning to an Orbit tab refreshes immediately without waiting for the polling interval',async()=>{
 const source=await readFile(new URL('../components/WorkspaceApp.tsx',import.meta.url),'utf8');
 const file=ts.createSourceFile('WorkspaceApp.tsx',source,ts.ScriptTarget.ES2022,true,ts.ScriptKind.TSX);let callback;
 function visit(node){if(ts.isCallExpression(node)&&node.expression.getText(file)==='useEffect'&&node.arguments[0]?.getText(file).includes("window.addEventListener('focus',focus)"))callback=node.arguments[0].getText(file);ts.forEachChild(node,visit);}visit(file);assert(callback);
 let reads=0;const events=()=>{const handlers=new Map();return {addEventListener:(type,fn)=>handlers.set(type,fn),removeEventListener:(type,fn)=>{if(handlers.get(type)===fn)handlers.delete(type);},emit:type=>handlers.get(type)?.()};};
 const window=events(),document={...events(),hidden:true},timers=new Set();
 const context=vm.createContext({window,document,location:{search:''},URLSearchParams,navigator:{},views:[],today:()=> '2026-11-04',liveDay:{current:'2026-11-04'},setInterval:fn=>{timers.add(fn);return fn;},clearInterval:fn=>timers.delete(fn),reload:()=>{reads++;}});
 vm.runInContext(ts.transpileModule('const cleanup=('+callback+')();',{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText,context);
 document.emit('visibilitychange');assert.equal(reads,0);
 document.hidden=false;document.emit('visibilitychange');assert.equal(reads,1,'A newly visible tab must not wait 30 seconds.');
 window.emit('focus');assert.equal(reads,2);document.hidden=true;window.emit('focus');assert.equal(reads,2);
 vm.runInContext('cleanup()',context);assert.equal(timers.size,0);document.hidden=false;document.emit('visibilitychange');window.emit('focus');assert.equal(reads,2);
});
