// Explicit test-only package transports. Production never imports this file.
import {register} from 'node:module';
if(process.env.ORBIT_WORKER_FIXTURE!=='1')throw new Error('Worker fixture requires explicit test mode.');
register('./worker-process-hooks.mjs',import.meta.url);
