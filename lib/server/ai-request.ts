// Persist a request reservation before sending it to the provider. Audio and
// inference bodies never belong in worker status or operational logs.
export type AiRequestLifecycle={signal?:AbortSignal;beforeRequest?:()=>Promise<void>;onText?:(text:string)=>void};
