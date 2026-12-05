function untilAborted<T>(work:Promise<T>,signal:AbortSignal) {
  signal.throwIfAborted();
  return new Promise<T>((resolve,reject)=>{
    const abort=()=>reject(signal.reason);
    signal.addEventListener('abort',abort,{once:true});
    work.then(value=>{signal.removeEventListener('abort',abort);resolve(value);},error=>{signal.removeEventListener('abort',abort);reject(error);});
    if(signal.aborted)abort();
  });
}
function pause(milliseconds:number,signal:AbortSignal) {
  signal.throwIfAborted();if(milliseconds<=0)return Promise.resolve();
  return new Promise<void>((resolve,reject)=>{
    const abort=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort);reject(signal.reason);};
    const timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve();},milliseconds);
    signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();
  });
}

export function createProviderRequest({request,spacingMs=2100,timeoutMs=20000}:{request?:typeof fetch;spacingMs?:number;timeoutMs?:number}={}) {
  let nextCodeforcesRequest=0,queue=Promise.resolve();
  return async function providerRequest(url:string,options?:RequestInit) {
    const signal=options?.signal?AbortSignal.any([options.signal,AbortSignal.timeout(timeoutMs)]):AbortSignal.timeout(timeoutMs);
    signal.throwIfAborted();
    if(url.startsWith('https://codeforces.com/api/')) {
      // Cancelled waiters leave no reserved future slot. Serialization keeps the
      // original process-local spacing without holding a sync after cancellation.
      const slot=queue.then(async()=>{signal.throwIfAborted();await pause(Math.max(0,nextCodeforcesRequest-Date.now()),signal);signal.throwIfAborted();nextCodeforcesRequest=Date.now()+spacingMs;});
      queue=slot.catch(()=>{});await untilAborted(slot,signal);
    }
    signal.throwIfAborted();
    const response=await (request||fetch)(url,{...options,signal});
    if(!response.ok) {
      if(url.startsWith('https://api.github.com/')&&response.headers.get('x-ratelimit-remaining')==='0')throw new Error('GitHub request limit exhausted. Add a read-only GitHub token or wait for the request limit to reset.');
      if(url.startsWith('https://api.github.com/')&&response.status===403)throw new Error('GitHub denied access. Verify your read-only token and repository permissions.');
      throw new Error('Provider returned '+response.status+'. Try again later or check credentials.');
    }
    return response;
  };
}
export const providerRequest=createProviderRequest();
