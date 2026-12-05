import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hash} from 'bcryptjs';
import {hashPassword} from 'better-auth/crypto';
import {verifyOrbitPassword} from '../lib/auth/passwords.ts';
import {signinFailure} from '../lib/auth/signin-failure.ts';

test('legacy bcrypt and native scrypt verify without changing the password or accepting malformed hashes',async()=>{
 const password='A fixture-only migrated credential!';
 for(const value of [await hash(password,4),await hashPassword(password)]){
  assert.equal(await verifyOrbitPassword({hash:value,password}),true);
  assert.equal(await verifyOrbitPassword({hash:value,password:'a different credential'}),false);
 }
 for(const value of ['$2b$31$'+'a'.repeat(53),'$2b$04$malformed','invalid',''])assert.equal(await verifyOrbitPassword({hash:value,password}),false);
});
test('sign-in distinguishes provider quota/rate/network failures from an actually rejected credential',()=>{
 assert.equal(signinFailure({status:402}),'provider-limit');assert.equal(signinFailure({status:429}),'rate-limited');
 assert.equal(signinFailure({status:400,code:'invalid_credentials'}),'invalid');assert.equal(signinFailure({status:400,code:'email_not_confirmed'}),'invalid');
 for(const value of [undefined,null,{status:503},{status:400,code:'unknown'},{status:0}])assert.equal(signinFailure(value),'unavailable');
});
