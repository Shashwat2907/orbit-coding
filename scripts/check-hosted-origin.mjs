import {extensionWorkspace} from './extension-workspace.mjs';
const manifest=extensionWorkspace({host_permissions:[],content_scripts:[{js:['relay.js'],matches:[]}]},process.env.ORBIT_APP_ORIGIN);
if(!manifest.homepage_url)throw new Error('Set ORBIT_APP_ORIGIN to the exact production HTTPS origin before a hosted build. Loopback and preview fallbacks are not accepted.');
console.log('Production HTTPS origin validated for the hosted extension package.');
