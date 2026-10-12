// One request at a time. An event arriving during a read gets one trailing
// refresh, so an accepted capture is never lost behind an older in-flight read.
export function coalescedRefresh(read:()=>Promise<void>){
 let running:Promise<void>|null=null,queued=false;
 return function refresh():Promise<void>{
  if(running){queued=true;return running;}
  running=(async()=>{do{queued=false;await read();}while(queued);})().finally(()=>{running=null;});
  return running;
 };
}
