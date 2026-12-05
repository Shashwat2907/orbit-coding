import {FIREFOX_EXTENSION_ID} from './extension-identity.mjs';

/** Advertise only an integrity-pinned release hosted by this workspace. */
export function firefoxUpdatePath(feed,origin){
 try{
  const base=new URL(origin);
  if(base.protocol!=='https:'||base.origin!==origin)return null;
  const updates=feed?.addons?.[FIREFOX_EXTENSION_ID]?.updates;
  if(!Array.isArray(updates)||updates.length!==1)return null;
  const release=updates[0],url=new URL(release.update_link);
  if(!/^\d+\.\d+\.\d+$/.test(release.version)||!/^sha256:[0-9a-f]{64}$/.test(release.update_hash)
   ||url.origin!==origin||url.username||url.password||url.search||url.hash
   ||url.pathname!==`/extension-updates/orbit-${release.version}.xpi`)return null;
  return url.pathname;
 }catch{return null;}
}
