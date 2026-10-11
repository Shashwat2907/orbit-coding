// Local authenticated development fixture. No platform submissions or timers.
// The temporary device grant is revoked; token values are never logged/saved.
import assert from 'node:assert/strict';
const base='http://127.0.0.1:5173',extensionId='a'.repeat(32),conversationId='verification:'+crypto.randomUUID();
async function site(path,method='GET',body){const r=await fetch(base+'/api/'+path,{method,headers:{Cookie:'__sites_local_auth=1',Origin:base,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()};}
const paired=await site('extension/pair','POST',{extensionId});assert.equal(paired.status,200);assert(paired.data.direct);const {token,ownerId,deviceId}=paired.data;
async function device(operation,body={},origin='chrome-extension://'+extensionId,credential=token){const r=await fetch(base+'/api/extension/device/'+operation,{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+credential,'X-Orbit-Owner':ownerId,'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:r.status,data:await r.json(),cors:r.headers.get('Access-Control-Allow-Origin')};}
try{
 assert.equal((await device('context',{},undefined,'invalid')).status,401);
 assert.equal((await device('context',{},'chrome-extension://'+'b'.repeat(32))).status,401);
 const ctx=await device('context');assert.equal(ctx.status,200);assert.equal(ctx.cors,'chrome-extension://'+extensionId);
 const requestId=crypto.randomUUID(),first={requestId,conversationId,text:'Validation only, not a learning solve: remember that my review target is named Cedar and the expected bound is linear time. Acknowledge briefly.',intent:'auto',fullSolution:false};
 const one=await device('coaching',first);assert.equal(one.status,200);assert(one.data.text,'Real first response required');
 const duplicate=await device('coaching',first);assert.equal(duplicate.data.replyId,one.data.replyId);
 const two=await device('coaching',{requestId:crypto.randomUUID(),conversationId,text:'What target name and expected bound did I give you earlier? Use the previous turn, not a new assumption.',intent:'auto',fullSolution:false});assert.equal(two.status,200);assert.match(two.data.text,/Cedar/i);assert.match(two.data.text,/linear|O\(n\)/i);
 const history=await device('thread',{conversationId});assert.equal(history.status,200);assert.equal(history.data.messages.length,4);
 assert.equal((await device('voice',{data:'',mimeType:'audio/webm'})).status,400);
 const preflight=await fetch(base+'/api/extension/device/context',{method:'OPTIONS',headers:{Origin:'chrome-extension://'+extensionId,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,content-type'}});assert.equal(preflight.status,204);assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),'chrome-extension://'+extensionId);
 const protectedRoute=await fetch(base+'/api/coach',{method:'POST',headers:{Origin:'https://unpaired.example','Content-Type':'application/json'},body:'{}'});assert.equal(protectedRoute.status,403);
 if(process.argv.includes('--code-context')){
  const fixtureId=crypto.randomUUID(),problemUrl='https://orbit.invalid/verification/'+fixtureId,codeThread='problem:orbit.invalid/verification/'+fixtureId;
  const context={problemUrl,title:'QA only — bounded integer sum',language:'C++',statement:'Return the sum of a vector of at most 100000 signed integers, each of magnitude at most 1000000000. The returned value is long long.',code:'long long total = 0;\nfor (int value : values) total += value;\nreturn total;',line:1,column:1};
  const before=await device('coaching',{requestId:crypto.randomUUID(),context,text:'QA only, not a practice solve. Review the numeric bound in this snapshot. Keep the answer brief; do not give a solution.',intent:'auto'});assert(before.data.text);
  const after=await device('coaching',{requestId:crypto.randomUUID(),context:{...context,statement:undefined,code:context.code.replace('long long total','int total')},text:'What changed since my previous snapshot? Does that preserve the numeric bound we discussed? Give a hint and name the risk, not a full solution.',intent:'auto'});assert.equal(after.status,200,after.data.error);assert.match(after.data.text,/overflow|32.bit|integer range/i);
  const stored=await device('thread',{conversationId:codeThread});assert.equal(stored.data.messages.length,4);
  const record=await site('coach?message='+stored.data.messages[0].id);assert.equal(record.status,200);assert.equal(record.data.context.length,4);assert.match(record.data.snapshot.code,/int total/);
  console.log('PASS: real C++ follow-up identifies the narrowed accumulator, reuses captured constraints, and saved continuation returns the latest source snapshot.');
 }
 console.log('PASS: direct backend without cookies/tab relay; origin/signature denial; real two-turn memory; idempotent reply; four persisted messages; empty audio rejection.');
}finally{const revoked=await site('extension/pair?deviceId='+deviceId,'DELETE');assert.equal(revoked.status,200);assert.equal((await device('context')).status,401);console.log('Temporary validation device revoked; other devices and learning progress preserved.');}
