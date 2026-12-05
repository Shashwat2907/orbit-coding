import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const [command,...args]=process.argv.slice(2);
if(!['build','start','dev'].includes(command))throw new Error('Expected build, start or dev.');
const env={...process.env,ORBIT_RUNTIME:'standalone',NEXT_TELEMETRY_DISABLED:'1'};
// Use the explicit Webpack aliases that isolate the legacy Workers adapters.
const child=spawn(process.execPath,[fileURLToPath(new URL('../node_modules/next/dist/bin/next',import.meta.url)),command,...(command==='build'||command==='dev'?['--webpack']:[]),...args],{env,stdio:'inherit'});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>child.kill(signal));
child.on('error',()=>{process.exitCode=1;});
child.on('exit',code=>{process.exitCode=code??1;});
