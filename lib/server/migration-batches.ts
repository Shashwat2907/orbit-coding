/** Bound storage traffic and drain all in-flight work before reporting failure. */
export async function migrationBatches<T>(values:T[],run:(value:T)=>Promise<unknown>) {
  for(let start=0;start<values.length;start+=4) {
    const settled=await Promise.allSettled(values.slice(start,start+4).map(run));
    const failure=settled.find(result=>result.status==='rejected');
    if(failure)throw failure.reason;
  }
}
