import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {downloadMozillaRelease,stageFirefoxRelease} from '../scripts/publish-firefox-update.mjs';
import {FIREFOX_EXTENSION_ID} from '../shared/extension-identity.mjs';

const origin='https://orbit-coding.vercel.app',url='https://addons.mozilla.org/firefox/downloads/file/1/orbit-0.8.24.xpi';
test('release downloads cannot be redirected to arbitrary servers or accept plain HTTP',async()=>{
 let calls=0;
 for(const input of ['https://example.org/firefox/downloads/file/1/a.xpi','http://addons.mozilla.org/firefox/downloads/file/1/a.xpi'])await assert.rejects(downloadMozillaRelease(input,async()=>{calls++;return new Response('bad');}));
 assert.equal(calls,0);
 await assert.rejects(downloadMozillaRelease(url,async()=>new Response(null,{status:302,headers:{location:'https://foreign.example/a.xpi'}})),/Mozilla HTTPS/);
 await assert.rejects(downloadMozillaRelease(url,async()=>new Response('missing',{status:404})),/HTTP 404/);
 assert.equal((await downloadMozillaRelease(url,async()=>new Response('fixture'))).toString(),'fixture');
});

test('a release must match submitted content and include a signature envelope before it can be advertised',async()=>{
 const folder=await mkdtemp(join(tmpdir(),'orbit-signed-release-'));
 try{
  const manifest={version:'0.8.24',homepage_url:origin+'/',browser_specific_settings:{gecko:{id:FIREFOX_EXTENSION_ID,update_url:origin+'/extension-updates/firefox.json'}}};
  await writeFile(join(folder,'manifest.json'),JSON.stringify(manifest));
  const python=`import sys,json
from zipfile import ZipFile
from pathlib import Path
p=Path(sys.argv[1]);m=(p/'manifest.json').read_text()
for name,code,envelope in [('unsigned.zip','expected',False),('envelope.xpi','expected',True),('newline.xpi','expected',True),('permissions.xpi','expected',True),('tampered.xpi','changed',True)]:
 with ZipFile(p/name,'w') as z:
  value=json.dumps(dict(json.loads(m),permissions=['new-permission'])) if name=='permissions.xpi' else m+'\\n' if name=='newline.xpi' else m
  z.writestr('manifest.json',value);z.writestr('background.js',code)
  if envelope:z.writestr('META-INF/mozilla.rsa','unit-test envelope: not a valid browser signature')`;
  const result=spawnSync('python3',['-c',python,folder]);assert.equal(result.status,0);
  const unsigned=join(folder,'unsigned.zip'),options={scratch:join(folder,'scratch'),output:join(folder,'public'),source:'unit-test fixture, not a signed browser build'};
  await assert.rejects(stageFirefoxRelease(await readFile(unsigned),unsigned,options),/signature envelope/);
  await assert.rejects(stageFirefoxRelease(await readFile(join(folder,'tampered.xpi')),unsigned,options),/differs|does not match/);
  await assert.rejects(stageFirefoxRelease(await readFile(join(folder,'permissions.xpi')),unsigned,options),/differs|does not match/);
  await stageFirefoxRelease(await readFile(join(folder,'newline.xpi')),unsigned,{...options,output:join(folder,'newline-output')});
  const receipt=await stageFirefoxRelease(await readFile(join(folder,'envelope.xpi')),unsigned,options);
  const feed=JSON.parse(await readFile(join(folder,'public/firefox.json'),'utf8')),release=feed.addons[FIREFOX_EXTENSION_ID].updates[0];
  assert.equal(release.update_hash,'sha256:'+receipt.sha256);assert.equal(release.update_link,origin+'/extension-updates/orbit-0.8.24.xpi');
  assert.equal(receipt.source,'unit-test fixture, not a signed browser build');
  await stageFirefoxRelease(await readFile(join(folder,'envelope.xpi')),unsigned,options);
  await writeFile(join(folder,'public/orbit-0.8.24.xpi'),'different');
  await assert.rejects(stageFirefoxRelease(await readFile(join(folder,'envelope.xpi')),unsigned,options),/different signed package/);
 }finally{await rm(folder,{recursive:true,force:true});}
});
