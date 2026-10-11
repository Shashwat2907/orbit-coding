import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../extension/editor.js',import.meta.url),'utf8');
function fixture({visible=true,code='int total = 0;',top=200}={}){
 let listener,reveals=0,focuses=0;const replies=[];
 const number={textContent:'3',getBoundingClientRect:()=>({left:300,right:330,top,height:20,bottom:top+20}),animate(){}};
 const node={querySelector:()=>({getBoundingClientRect:()=>({left:350})}),querySelectorAll:()=>visible?[number]:[],getBoundingClientRect:()=>({left:280,right:1100,top:100,bottom:500})};
 const model={getLineCount:()=>10,getValue:()=>code},editor={getModel:()=>model,getDomNode:()=>node,revealLineInCenter(){reveals++;},focus(){focuses++;}};
 const window={monaco:{editor:{getEditors:()=>[editor],getModels:()=>[model]}},addEventListener(_name,fn){listener=fn;},postMessage(data){replies.push(data);}};
 vm.runInNewContext(source,{window,document:{querySelector:()=>node,querySelectorAll:()=>visible?[number]:[]},location:{origin:'https://leetcode.com'},innerWidth:1200,innerHeight:800,requestAnimationFrame:fn=>fn(),matchMedia:()=>({matches:false})});
 return {replies,send(data){listener({source:window,origin:'https://leetcode.com',data:{channel:'orbit-editor-request',purpose:'locate-line',requestId:'test',line:3,...data}});},get reveals(){return reveals;},get focuses(){return focuses;}};
}
test('automatic guidance only measures a visible line and never scrolls or steals focus',()=>{
 const f=fixture();f.send({reveal:false,expectedCode:'int total = 0;'});assert.equal(f.reveals,0);assert.equal(f.focuses,0);assert.equal(f.replies[0].bounds.top,200);
});
test('offscreen, missing and changed code return no invented destination',()=>{
 for(const options of [{visible:false},{top:900},{code:'new snapshot'}]){const f=fixture(options);f.send({reveal:false,expectedCode:'int total = 0;'});assert.equal(f.replies[0].bounds,null);assert.equal(f.reveals,0);}
});
test('an explicit show-line action can reveal the line without editing source or caret',()=>{
 const f=fixture();f.send({reveal:true});assert.equal(f.reveals,1);assert.equal(f.focuses,0);assert(f.replies[0].bounds);
});
test('the highlight bounds cover the writable row rather than just its line number',()=>{
 const f=fixture({code:'\n\n\n'});f.send({reveal:true,expectedCode:'\n\n\n'});assert.deepEqual(JSON.parse(JSON.stringify(f.replies[0].bounds)),{left:350,top:200,height:20,editorRight:1100});
});
