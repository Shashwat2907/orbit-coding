import updates from '@/public/extension-updates/firefox.json';
import {firefoxUpdatePath} from '@/shared/firefox-updates.mjs';
// Public package selection only. No cookies, account state or redirects to an
// external host; browser-specific files must not be shared through a UA cache.
export function GET(request:Request){
 const firefox=/\bFirefox\/\d+/.test(request.headers.get('user-agent')||'');
 return new Response(null,{status:307,headers:{
  Location:firefox?(firefoxUpdatePath(updates,process.env.ORBIT_APP_ORIGIN)||'/orbit-extension-firefox.zip'):'/orbit-extension.zip',
  'Cache-Control':'private, no-store',Vary:'User-Agent',
 }});
}
