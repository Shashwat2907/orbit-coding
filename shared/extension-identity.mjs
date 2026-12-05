export const FIREFOX_EXTENSION_ID='orbit-companion@orbit.local';
export const SAFARI_EXTENSION_ID='app.orbit.coding.companion.Extension';
export const chromiumExtensionId=/^[a-p]{32}$/;
export const firefoxExtensionOrigin=/^moz-extension:\/\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
export const safariExtensionOrigin=/^safari-web-extension:\/\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

// Browser protocol IDs and installation origins are separate identities.
// Bind both. Safari UUID text may use either hex casing; normalize only after
// validating the entire origin, never paths, ports or different installations.
export function pairedExtensionOrigin(extensionId,origin){
 if(typeof extensionId==='string'&&chromiumExtensionId.test(extensionId)){
  const expected='chrome-extension://'+extensionId;
  if(origin!==undefined&&origin!==expected)throw new Error('Invalid extension identity.');
  return expected;
 }
 if(extensionId===FIREFOX_EXTENSION_ID&&typeof origin==='string'&&firefoxExtensionOrigin.test(origin))return origin;
 if(extensionId===SAFARI_EXTENSION_ID&&typeof origin==='string'&&safariExtensionOrigin.test(origin))return origin.toLowerCase();
 throw new Error('Invalid extension identity.');
}
