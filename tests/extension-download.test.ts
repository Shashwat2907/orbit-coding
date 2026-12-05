import test from 'node:test';
import assert from 'node:assert/strict';
import {moduleAt} from './fixtures/module-at.ts';
import {firefoxUpdatePath} from '../shared/firefox-updates.mjs';
const route=(updates:unknown)=>moduleAt<typeof import('../app/api/extension/download/route.ts')>('app/api/extension/download/route.ts',{
 '@/public/extension-updates/firefox.json':{default:updates},'@/shared/firefox-updates.mjs':{firefoxUpdatePath},
},{process:{env:{ORBIT_APP_ORIGIN:'https://orbit-coding.vercel.app'}}});
test('Firefox-family downloads select their package without changing Chromium links or caching across browsers',()=>{
 const {GET}=route({addons:{}});
 for(const [ua,path] of [
  ['Mozilla/5.0 Gecko/20100101 Firefox/140.0','/orbit-extension-firefox.zip'],
  ['Mozilla/5.0 Chrome/148.0.0.0 Safari/537.36','/orbit-extension.zip'],
  ['','/orbit-extension.zip'],
 ]){
  const response=GET(new Request('http://localhost:5173/api/extension/download',{headers:{'user-agent':ua}}));
  assert.equal(response.status,307);assert.equal(response.headers.get('Location'),path);assert.equal(response.headers.get('Cache-Control'),'private, no-store');assert.equal(response.headers.get('Vary'),'User-Agent');
 }
});
test('a published integrity-pinned Firefox release replaces the unsigned download, only for Firefox',()=>{
 const {GET}=route({addons:{'orbit-companion@orbit.local':{updates:[{version:'0.8.24',update_link:'https://orbit-coding.vercel.app/extension-updates/orbit-0.8.24.xpi',update_hash:'sha256:'+'a'.repeat(64)}]}}});
 assert.equal(GET(new Request('https://orbit-coding.vercel.app/api/extension/download',{headers:{'user-agent':'Firefox/140.0'}})).headers.get('location'),'/extension-updates/orbit-0.8.24.xpi');
 assert.equal(GET(new Request('https://orbit-coding.vercel.app/api/extension/download',{headers:{'user-agent':'Chrome/148.0'}})).headers.get('location'),'/orbit-extension.zip');
});
