// MAIN world: observe only same-origin LeetCode submission requests/responses.
// Response clones leave the site's original request and body untouched.
(()=>{
 if(window.__orbitSubmissionBridge)return;window.__orbitSubmissionBridge=true;
 const original=window.fetch,own=new Map();
 function emit(type,payload){window.postMessage({channel:'orbit-platform',type,payload},location.origin);}
 function url(input){try{return new URL(typeof input==='string'?input:input.url,location.href);}catch{return null;}}
 window.fetch=async function(input,init){
  const target=url(input),isOwn=target?.origin===location.origin;
  const submit=isOwn&&target.pathname.match(/^\/problems\/([^/]+)\/submit\/?$/),check=isOwn&&target.pathname.match(/^\/submissions\/detail\/(\d+)\/check\/?$/);
  let attempt=null;
  if(submit){try{const raw=init?.body??(input instanceof Request?await input.clone().text():''),body=JSON.parse(raw);if(typeof body.typed_code==='string'&&body.typed_code.length<=100000)attempt={provider:'leetcode',problemUrl:'https://leetcode.com/problems/'+submit[1]+'/',title:submit[1].replaceAll('-',' '),code:body.typed_code,language:String(body.lang||'Unknown'),timestamp:new Date().toISOString()};}catch{}}
  if(attempt)emit('submitting',attempt);
  const response=await original.call(this,input,init);
  if(isOwn&&(submit||check||target.pathname==='/graphql'||target.pathname==='/graphql/')){
   response.clone().json().then(data=>{
    if(submit&&attempt&&data.submission_id){const id=String(data.submission_id);own.set(id,{...attempt,providerId:id});emit('submitted',own.get(id));if(own.size>40)own.delete(own.keys().next().value);}
    if(check&&data.state==='SUCCESS')emit('verdict',{providerId:check[1],verdict:data.status_msg,runtime:data.status_runtime,memory:data.status_memory,...own.get(check[1])});
    const detail=data.data?.submissionDetails;if(detail?.id&&detail.question?.titleSlug&&typeof detail.code==='string')emit('history-detail',{provider:'leetcode',providerId:String(detail.id),problemUrl:'https://leetcode.com/problems/'+detail.question.titleSlug+'/',title:detail.question.title,code:detail.code.slice(0,100000),language:detail.lang?.name||'Unknown',timestamp:new Date(Number(detail.timestamp)*1000).toISOString(),verdict:({10:'Accepted',11:'Wrong Answer',14:'Time Limit Exceeded',15:'Runtime Error',16:'Memory Limit Exceeded',20:'Compilation Error'})[detail.statusCode]||'Pending',runtime:detail.runtimeDisplay,memory:detail.memoryDisplay});
   }).catch(()=>{});
  }
  return response;
 };
})();
