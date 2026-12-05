export function queueSummary(queue,ownerId,origin){
 const active=queue.filter(item=>item.ownerId===ownerId&&item.origin===origin);
 const recordings=active.filter(item=>item.kind==='editor').length,profiles=active.filter(item=>item.kind==='profile').length;
 const submissions=active.length-recordings-profiles;
 const parts=[`${submissions.toLocaleString()} submission${submissions===1?'':'s'}`,`${recordings.toLocaleString()} replay event${recordings===1?'':'s'}`];
 if(profiles)parts.push(`${profiles.toLocaleString()} profile update${profiles===1?'':'s'}`);
 return {total:active.length,held:queue.length-active.length,submissions,recordings,profiles,message:parts.join(' · ')};
}
