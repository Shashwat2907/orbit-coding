// Only verified model names are cached. No key, audio or user transcript is kept.
// The key fingerprint scopes catalog access; persisted entries are owner-private.
export function speechModelCache({fingerprint,discover,read,write,eligible,now=Date.now}){
 const ready=new Map(),pending=new Map();
 return async function modelFor(owner,key){
  const hash=await fingerprint(key),id=owner+':'+hash,time=now();
  const valid=entry=>entry&&entry.fingerprint===hash&&eligible.includes(entry.model)&&Number.isFinite(entry.until)&&entry.until>time;
  if(valid(ready.get(id)))return ready.get(id).model;
  if(pending.has(id))return pending.get(id);
  const work=(async()=>{
   let cached;try{cached=await read(owner);}catch{/* Cache loss must not prevent a fresh catalog check. */}
   if(valid(cached)){ready.set(id,cached);return cached.model;}
   const model=await discover(key);if(!eligible.includes(model))throw new Error('Unsupported natural voice model.');
   const entry={fingerprint:hash,model,until:now()+3600000};if(ready.size>=100)ready.clear();ready.set(id,entry);
   try{await write(owner,entry);}catch{/* A verified in-memory result remains usable. */}return model;
  })();pending.set(id,work);
  try{return await work;}finally{pending.delete(id);}
 };
}
