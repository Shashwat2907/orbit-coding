import {test} from 'node:test';
import assert from 'node:assert/strict';
import {moduleAt} from './fixtures/module-at.ts';

test('a migrated legacy preview refuses to expose its writable bindings',()=>{
 const env={ORBIT_LEGACY_FROZEN:'1',DB:{privateFixture:true},BUCKET:{privateFixture:true}};
 const runtime=moduleAt<{environment():unknown}>('lib/server/runtime.ts',{'cloudflare:workers':{env}});
 assert.throws(()=>runtime.environment(),/legacy workspace is frozen/);
 env.ORBIT_LEGACY_FROZEN='0';assert.equal(runtime.environment(),env);
});
