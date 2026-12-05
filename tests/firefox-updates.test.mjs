import test from 'node:test';
import assert from 'node:assert/strict';
import {firefoxUpdatePath} from '../shared/firefox-updates.mjs';
import {FIREFOX_EXTENSION_ID} from '../shared/extension-identity.mjs';
const origin='https://orbit-coding.vercel.app';
const release={version:'0.8.24',update_link:origin+'/extension-updates/orbit-0.8.24.xpi',update_hash:'sha256:'+'a'.repeat(64)};
const feed=row=>({addons:{[FIREFOX_EXTENSION_ID]:{updates:row?[row]:[]}}});
test('empty update feeds advertise nothing, and valid hosted releases resolve to their local path',()=>{
 assert.equal(firefoxUpdatePath(feed(),origin),null);
 assert.equal(firefoxUpdatePath(feed(release),origin),'/extension-updates/orbit-0.8.24.xpi');
});
test('foreign hosts, ZIPs, credentials, mismatched versions and missing hashes cannot become install links',()=>{
 for(const row of [
  {...release,update_link:'https://foreign.example/extension-updates/orbit-0.8.24.xpi'},
  {...release,update_link:origin+'/orbit-extension-firefox.zip'},
  {...release,update_link:'https://user:password@orbit-coding.vercel.app/extension-updates/orbit-0.8.24.xpi'},
  {...release,version:'0.8.25'}, {...release,update_hash:undefined},
  {...release,update_link:release.update_link+'?redirect=foreign'},
 ])assert.equal(firefoxUpdatePath(feed(row),origin),null);
 assert.equal(firefoxUpdatePath(feed(release),'http://localhost:5173'),null);
 assert.equal(firefoxUpdatePath({addons:{other:{updates:[release]}}},origin),null);
});
