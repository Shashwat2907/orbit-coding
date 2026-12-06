import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
import {coalescedRefresh} from '../lib/client/coalesced-refresh.ts';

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
 let reads=0;const window={},context=vm.createContext({window,location:{origin:'http://localhost:5173'},document:{hidden:false},captureRefreshPending:{current:false},reload:async()=>{reads++;}});
 vm.runInContext(ts.transpileModule('const handler=async(e:MessageEvent)=>{'+handler+'};',{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText,context);
 const receive=vm.runInContext('handler',context),data={channel:'orbit-extension',type:'capture-committed'};
 await receive({source:window,origin:'http://localhost:5173',data});assert.equal(reads,1);
 await receive({source:{},origin:'http://localhost:5173',data});await receive({source:window,origin:'https://other.invalid',data});assert.equal(reads,1);
 context.document.hidden=true;await receive({source:window,origin:'http://localhost:5173',data});assert.equal(reads,1);assert.equal(context.captureRefreshPending.current,true);
});

test('returning to an Orbit tab refreshes immediately without waiting for the polling interval',async()=>{
 const source=await readFile(new URL('../components/WorkspaceApp.tsx',import.meta.url),'utf8');
 const file=ts.createSourceFile('WorkspaceApp.tsx',source,ts.ScriptTarget.ES2022,true,ts.ScriptKind.TSX);let callback;
 function visit(node){if(ts.isCallExpression(node)&&node.expression.getText(file)==='useEffect'&&node.arguments[0]?.getText(file).includes("window.addEventListener('focus',focus)"))callback=node.arguments[0].getText(file);ts.forEachChild(node,visit);}visit(file);assert(callback);
 let reads=0;const events=()=>{const handlers=new Map();return {addEventListener:(type,fn)=>handlers.set(type,fn),removeEventListener:(type,fn)=>{if(handlers.get(type)===fn)handlers.delete(type);},emit:type=>handlers.get(type)?.()};};
 const window=events(),document={...events(),hidden:true},timers=new Set();
 const context=vm.createContext({window,document,location:{search:''},URLSearchParams,navigator:{},views:[],today:()=> '2026-11-04',liveDay:{current:'2026-11-04'},trackerTabFrom:()=> 'problems',setTrackerTab:()=>{},setInterval:fn=>{timers.add(fn);return fn;},clearInterval:fn=>timers.delete(fn),reload:()=>{reads++;}});
 vm.runInContext(ts.transpileModule('const cleanup=('+callback+')();',{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText,context);
 document.emit('visibilitychange');assert.equal(reads,0);
 document.hidden=false;document.emit('visibilitychange');assert.equal(reads,1,'A newly visible tab must not wait 30 seconds.');
 window.emit('focus');assert.equal(reads,2);document.hidden=true;window.emit('focus');assert.equal(reads,2);
 vm.runInContext('cleanup()',context);assert.equal(timers.size,0);document.hidden=false;document.emit('visibilitychange');window.emit('focus');assert.equal(reads,2);
});


test('a saved capture arriving during an edit refreshes when the edit finishes',async()=>{
 const source=await readFile(new URL('../components/WorkspaceApp.tsx',import.meta.url),'utf8');
 const file=ts.createSourceFile('WorkspaceApp.tsx',source,ts.ScriptTarget.ES2022,true,ts.ScriptKind.TSX);
 const declarations=[],effects=[];
 function visit(node){
  if(ts.isFunctionDeclaration(node)&&['reload','preserveContextResets'].includes(node.name?.text))declarations.push(node.getText(file));
  if(ts.isCallExpression(node)&&node.expression.getText(file)==='useEffect'&&node.arguments[1]?.getText(file)==='[busy]')effects.push(node.arguments[0].getText(file));
  ts.forEachChild(node,visit);
 }
 visit(file);
 assert.equal(declarations.length,2);
 const requests=[],shown=[];
 let busy=true;
 const context=vm.createContext({
  coalescedRefresh,refreshWorkspace:{current:null},readTag:{current:null},sRef:{current:{revision:4}},localContextResets:{current:new Map()},
  captureRefreshPending:{current:false},busyRef:{get current(){return busy;}},
  document:{hidden:false},get busy(){return busy;},AbortController,setTimeout,clearTimeout,
  fetch:async(url)=>{requests.push(url);return {ok:true,json:async()=>({revision:5}),headers:new Headers()};},
  setS:value=>shown.push(value.revision)
 });
 vm.runInContext(ts.transpileModule(declarations.join('\n'),{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText,context);
 const handler=source.match(/const handler=async\(e:MessageEvent\)=>\{(.*?)\};window.addEventListener\('message',handler\)/s)?.[1];
 assert.ok(handler);
 const window={};
 Object.assign(context,{window,location:{origin:'http://localhost:5173'}});
 vm.runInContext(ts.transpileModule('const receive=async(e:MessageEvent)=>{'+handler+'};',{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText,context);
 const receive=vm.runInContext('receive',context);
 await receive({source:window,origin:context.location.origin,data:{channel:'orbit-extension',type:'capture-committed'}});
 await receive({source:window,origin:context.location.origin,data:{channel:'orbit-extension',type:'capture-committed'}});
 assert.deepEqual(requests,[],'Background refresh waits for the active mutation');
 busy=false;
 for(const effect of effects)await vm.runInContext('('+effect+')()',context);
 for(let i=0;i<8;i++)await Promise.resolve();
 assert.deepEqual(requests,['/api/workspace'],'The saved capture is read when the edit settles');
 assert.deepEqual(shown,[5]);
});

test('visible Orbit checks for provider sync without an extension and leaves idle Tracker rows alone',async()=>{
 const source=await readFile(new URL('../components/WorkspaceApp.tsx',import.meta.url),'utf8');
 const file=ts.createSourceFile('WorkspaceApp.tsx',source,ts.ScriptTarget.ES2022,true,ts.ScriptKind.TSX);
 let effect;
 function visit(node){
  if(ts.isCallExpression(node)&&node.expression.getText(file)==='useEffect'&&node.arguments[0]?.getText(file).includes("fetch('/api/sync'"))effect=node.arguments[0].getText(file);
  ts.forEachChild(node,visit);
 }
 visit(file);
 assert.ok(effect);
 let now=0,requests=0,refreshes=0,timer,visibility,changed=false;
 const document={hidden:true,addEventListener:(_type,callback)=>{visibility=callback;},removeEventListener:()=>{visibility=undefined;}};
 const context=vm.createContext({document,busyRef:{current:false},performance:{now:()=>now},AbortController,
  setInterval:(callback,ms)=>{assert.equal(ms,900_000);timer=callback;return 1;},clearInterval:()=>{timer=undefined;},
  fetch:async(_url,{signal})=>{assert.equal(signal.aborted,false);requests++;return {ok:true,json:async()=>({changed})};},
  reload:async()=>{refreshes++;},
 });
 const script=ts.transpileModule('('+effect+')()', {compilerOptions:{target:ts.ScriptTarget.ES2022}});
 const cleanup=vm.runInContext(script.outputText,context);
 assert.equal(requests,0);
 document.hidden=false;await visibility();assert.equal(requests,1);assert.equal(refreshes,0);
 now=899_999;await visibility();assert.equal(requests,1);
 now++;changed=true;await timer();assert.equal(requests,2);assert.equal(refreshes,1);
 document.hidden=true;now+=900_000;await timer();assert.equal(requests,2);
 cleanup();assert.equal(timer,undefined);assert.equal(visibility,undefined);
});
