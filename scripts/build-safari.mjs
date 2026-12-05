import {execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,readFileSync,writeFileSync,cpSync} from 'node:fs';
import {join,resolve} from 'node:path';
const root=resolve(import.meta.dirname,'..');
const developer=process.env.DEVELOPER_DIR||'/Applications/Xcode.app/Contents/Developer';
if(process.platform!=='darwin'||!existsSync(join(developer,'usr/bin/xcodebuild')))throw new Error('The Safari Mac app requires full Xcode on macOS.');
const env={...process.env,DEVELOPER_DIR:developer};
const run=(bin,args)=>execFileSync(bin,args,{cwd:root,env,stdio:'inherit'});
run(process.execPath,['scripts/package-extension.mjs','--safari']);
const version=JSON.parse(readFileSync(join(root,'work/safari-extension/manifest.json'),'utf8')).version;
// Keep every native project isolated. Never overwrite an owner's Xcode project.
const directory=join(root,'work/safari-builds',new Date().toISOString().replace(/[:.]/g,'-'));
mkdirSync(directory,{recursive:true});
run('xcrun',['safari-web-extension-packager',join(root,'work/safari-extension'),'--project-location',join(directory,'native'),'--app-name','Orbit Safari','--bundle-identifier','app.orbit.coding.companion','--macos-only','--swift','--copy-resources','--no-open','--no-prompt']);
const project=join(directory,'native/Orbit Safari/Orbit Safari.xcodeproj');
// Apple's template derives the containing app ID from its display name even
// when the extension ID was explicitly supplied. Keep the required prefix.
const projectFile=['project.xcproj','project.pbxproj'].map(name=>join(project,name)).find(existsSync);
if(!projectFile)throw new Error('The generated Xcode project has no build configuration.');
const configuration=readFileSync(projectFile,'utf8');
if(!configuration.includes('app.orbit.coding.Orbit-Safari'))throw new Error('Review the generated containing app identifier.');
writeFileSync(projectFile,configuration.replaceAll('app.orbit.coding.Orbit-Safari','app.orbit.coding.companion'));
run('xcodebuild',['-project',project,'-scheme','Orbit Safari','-configuration','Release','-derivedDataPath',join(directory,'build'),'-destination','generic/platform=macOS','CODE_SIGN_IDENTITY=-','CODE_SIGN_STYLE=Manual','DEVELOPMENT_TEAM=','MACOSX_DEPLOYMENT_TARGET=15.0','MARKETING_VERSION='+version,'CURRENT_PROJECT_VERSION='+version,'build']);
const app=join(directory,'build/Build/Products/Release/Orbit Safari.app');
run('codesign',['--verify','--deep','--strict',app]);
const release=join(directory,'release');mkdirSync(release);cpSync(app,join(release,'Orbit Safari.app'),{recursive:true});
cpSync(join(root,'docs/safari-mac-install.md'),join(release,'Read me first.md'));
const archive=join(directory,'Orbit-Safari-'+version+'-Mac.zip');
run('ditto',['-c','-k','--sequesterRsrc','--keepParent',release,archive]);
writeFileSync(join(directory,'build-receipt.json'),JSON.stringify({version,app,archive,signing:'ad-hoc-development',hostedOrigin:process.env.ORBIT_APP_ORIGIN||null,browserVerified:false},null,2)+'\n');
console.log('Safari development app: '+app+'\nDownload archive: '+archive+'\nThis is an ad hoc development build, not Apple Developer ID signed or notarized.');
