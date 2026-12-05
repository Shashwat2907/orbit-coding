import {test} from 'node:test';
import assert from 'node:assert/strict';
import {collectPrivateOwnerInput,privateOwnerFailure} from '../scripts/private-owner-input.mjs';
import {validatePrivateOwnerInput,PrivateOwnerInputError} from '../lib/auth/private-owner.ts';

function reader(questions,passwords){
 const notices=[];
 return {notices,question:async()=>{assert(questions.length);return questions.shift();},hidden:async()=>{assert(passwords.length);return passwords.shift();},notice:text=>notices.push(text)};
}
test('owner input retries mismatched and short passwords without printing their values',async()=>{
 const secret='Valid synthetic fixture password!',r=reader(['owner@fixture.invalid','Owner'],[secret,'incorrect-confirmation','short','short',secret,secret]);
 const input=await collectPrivateOwnerInput('create',r);
 assert.equal(input.password,secret);assert.equal(r.notices.length,2);
 assert.match(r.notices[0],/did not match/);assert.match(r.notices[1],/12/);
 for(const value of [secret,'incorrect-confirmation','short'])assert(!r.notices.join('\n').includes(value));
});
test('owner input explains and corrects email/name errors while preserving validated hidden input',async()=>{
 const secret='Valid synthetic fixture password!',r=reader(['incomplete','   ',' OWNER@fixture.invalid ','Owner'],[secret,secret]);
 const input=await collectPrivateOwnerInput('create',r);
 assert.equal(input.email,'owner@fixture.invalid');assert.equal(input.name,'Owner');
 assert.equal(r.notices.length,2);assert.match(r.notices[0],/email/);assert.match(r.notices[1],/display name/);
 assert(!r.notices.join('\n').includes(secret));
});
test('server provisioning still validates inputs independently of terminal collection',()=>{
 const input={mode:'create',email:'owner@fixture.invalid',name:'Owner',password:'Synthetic fixture password!'};
 for(const [field,value] of [['email','invalid'],['name','   '],['password','short']]){
  assert.throws(()=>validatePrivateOwnerInput({...input,[field]:value}),error=>error instanceof PrivateOwnerInputError&&error.field===field);
 }
});
test('setup diagnostics expose a stage and safe hint but never arbitrary database error contents',()=>{
 const secret='never-print-this-password-or-sql-parameter';
 for(const stage of ['arguments','configuration','terminal','database-connection','database-reconnect','role-check','input','account-write']){
  for(const code of [undefined,'28P01','42501','42P01','ENOTFOUND','23505']){
   const message=privateOwnerFailure(stage,{code,message:secret,detail:secret,query:secret});
   assert(message.includes(stage));assert(!message.includes(secret));
  }
 }
});
