import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {FIREFOX_EXTENSION_ID} from '../shared/extension-identity.mjs';
import {firefoxUpdatePath} from '../shared/firefox-updates.mjs';

const mozillaHosts=new Set(['addons.mozilla.org','addons.cdn.mozilla.net']);
export async function downloadMozillaRelease(value,fetcher=fetch){
 let url=new URL(value);
 if(url.hostname!=='addons.mozilla.org'||!/^\/firefox\/downloads\/file\/\d+\/[^/]+\.xpi$/.test(url.pathname))throw Error('Use the signed XPI download link from Mozilla.');
 for(let redirects=0;redirects<=5;redirects++){
  if(url.protocol!=='https:'||!mozillaHosts.has(url.hostname)||url.username||url.password||url.search||url.hash)throw Error('The release must stay on Mozilla HTTPS download hosts.');
  const response=await fetcher(url,{redirect:'manual',signal:AbortSignal.timeout(30000)});
  if([301,302,303,307,308].includes(response.status)){const location=response.headers.get('location');await response.body?.cancel();if(!location)throw Error('Mozilla returned an incomplete redirect.');url=new URL(location,url);continue;}
  if(!response.ok||!response.body)throw Error('Mozilla did not return the signed release (HTTP '+response.status+').');
  const chunks=[];let length=0;
  for await(const chunk of response.body){length+=chunk.length;if(length>5_000_000)throw Error('The signed release exceeds the package limit.');chunks.push(chunk);}
  return Buffer.concat(chunks);
 }
 throw Error('Mozilla returned too many redirects.');
}
export function compareSignedRelease(signed,unsigned){
 const python=`import sys,json,hashlib,io
from zipfile import ZipFile
signed_path,unsigned_path=sys.argv[1:]
with ZipFile(signed_path) as s,ZipFile(unsigned_path) as u:
 for z in [s,u]:
  names=z.namelist()
  assert len(names)==len(set(names)), 'Duplicate package entries'
  assert all(not n.startswith('/') and '..' not in n.split('/') for n in names), 'Unsafe package path'
  assert sum(i.file_size for i in z.infolist())<15000000, 'Expanded package too large'
  assert z.testzip() is None, 'Damaged ZIP'
 # The signed manifest can lose its final newline. Permit only that formatting
 # difference; all executable/resource bytes and other manifest bytes must match.
 nonmeta=lambda z:{n:hashlib.sha256(z.read(n).rstrip(b'\\r\\n') if n=='manifest.json' else z.read(n)).hexdigest() for n in z.namelist() if not n.upper().startswith('META-INF/') and not n.endswith('/')}
 assert nonmeta(s)==nonmeta(u), 'Signed content differs from the submitted build'
 names=set(s.namelist())
 assert 'META-INF/mozilla.rsa' in names or 'META-INF/cose.sig' in names, 'Missing Mozilla signature envelope'
 print(json.dumps(json.loads(s.read('manifest.json'))))`;
 const result=spawnSync('python3',['-c',python,signed,unsigned],{encoding:'utf8',maxBuffer:100000,timeout:30000});
 if(result.status!==0)throw Error('The Mozilla release does not match the submitted package, is damaged, or lacks a signature envelope.');
 return JSON.parse(result.stdout);
}
export async function stageFirefoxRelease(bytes,unsigned,{output=resolve('public/extension-updates'),scratch=resolve('work/firefox-release'),source='Owner-supplied Mozilla download'}={}){
 await mkdir(scratch,{recursive:true});
 const path=resolve(scratch,'mozilla-release.xpi');await writeFile(path,bytes,{mode:0o600});
 const manifest=compareSignedRelease(path,resolve(unsigned)),gecko=manifest.browser_specific_settings?.gecko;
 const origin=new URL(manifest.homepage_url).origin,version=manifest.version;
 if(!/^\d+\.\d+\.\d+$/.test(version)||gecko?.id!==FIREFOX_EXTENSION_ID||gecko?.update_url!==origin+'/extension-updates/firefox.json')throw Error('The signed package identity, version or update feed is incorrect.');
 const hash='sha256:'+createHash('sha256').update(bytes).digest('hex');
 const feed={addons:{[FIREFOX_EXTENSION_ID]:{updates:[{version,update_link:origin+`/extension-updates/orbit-${version}.xpi`,update_hash:hash}]}}};
 if(!firefoxUpdatePath(feed,origin))throw Error('The update destination is invalid.');
 await mkdir(output,{recursive:true});const destination=resolve(output,`orbit-${version}.xpi`);
 let previous;try{previous=await readFile(destination);}catch(error){if(error.code!=='ENOENT')throw error;}
 if(previous&&!previous.equals(bytes))throw Error('A different signed package already exists for this version.');
 const feedPath=resolve(output,'firefox.json');let old;try{old=JSON.parse(await readFile(feedPath,'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
 const oldVersion=old?.addons?.[FIREFOX_EXTENSION_ID]?.updates?.[0]?.version;
 const compare=(a,b)=>{const left=a.split('.').map(Number),right=b.split('.').map(Number);for(let i=0;i<3;i++)if(left[i]!==right[i])return left[i]-right[i];return 0;};
 if(oldVersion&&compare(oldVersion,version)>0)throw Error('Refusing to replace a newer release with an older one.');
 await writeFile(destination,bytes);await writeFile(feedPath,JSON.stringify(feed,null,2)+'\n');
 return {version,origin,bytes:bytes.length,sha256:hash.slice(7),source,submittedContentMatched:true,signatureEnvelopePresent:true};
}
export async function publishFirefoxUpdate(url,unsigned,options={}){
 const bytes=await downloadMozillaRelease(url,options.fetcher||fetch);
 return stageFirefoxRelease(bytes,unsigned,{...options,source:'Mozilla HTTPS'});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{const local=process.argv[2]==='--local';const [input,unsigned,...extra]=process.argv.slice(local?3:2);if(!input||!unsigned||extra.length)throw Error('Use a Mozilla signed download URL (or --local signed.xpi) and the exact submitted ZIP.');if(local&&!input.endsWith('.xpi'))throw Error('Use the signed .xpi file, not an unsigned ZIP.');console.log(JSON.stringify(local?await stageFirefoxRelease(await readFile(input),unsigned):await publishFirefoxUpdate(input,unsigned),null,2));}
 catch(error){console.error(error.message);process.exitCode=1;}
}
