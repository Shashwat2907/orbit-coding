import {hostedWorkspace} from './workspace-origin.js';
import {queueSummary} from './queue-summary.js';
import {mountOrby} from './orby-renderer.js';
const $=id=>document.getElementById(id),available=Boolean(globalThis.chrome?.runtime?.id);let rig=null,restTimer=null,reactionTimer=null,busy=false,recording=false;
const hosted=available?hostedWorkspace(chrome.runtime.getManifest()):null;
if(available)$('version').textContent='v'+chrome.runtime.getManifest().version;
const hostedOption=$('workspace-target').querySelector('option[value=hosted]');hostedOption.disabled=!hosted;hostedOption.textContent=hosted?'Hosted Orbit · '+new URL(hosted).hostname:'Hosted Orbit · available after deployment';
try{rig=mountOrby($('robot'));}catch{$('robot').classList.add('orby-fallback');$('robot').insertAdjacentHTML('afterbegin','<span class="fallback-face" aria-hidden="true">··</span>');}
function state(s){rig?.setState(s);$('robot').dataset.state=s;$('presence-title').textContent=({thinking:'Bringing your context.',listening:'I’m listening.',helping:'Back to your work.',uncertain:'Let’s check the connection.',resting:'Here when you need me.',greeting:'Hey. Ready to begin?'})[s]||'Ready when you are.';}
function idle(){clearTimeout(restTimer);if(busy)return;state($('question').value?'attentive':'idle');restTimer=setTimeout(()=>{if(!busy&&!$('question').value)state('resting');},20000);}
$('hello').onclick=()=>{if(busy)return;clearTimeout(restTimer);clearTimeout(reactionTimer);state('greeting');reactionTimer=setTimeout(idle,2000);};
$('robot').addEventListener('pointerenter',()=>{if(!busy&&!recording)idle();});
$('question').oninput=idle;$('question').onfocus=()=>state('attentive');$('question').onblur=idle;
$('settings-toggle').onclick=()=>{const opening=$('capture-settings').hidden;$('capture-settings').hidden=!opening;$('settings-toggle').setAttribute('aria-expanded',String(opening));state(opening?'helping':'idle');};
async function status(){if(!available){$('connection').textContent='Visual preview';$('status').textContent='Browser capture is available in the installed extension.';$('capture-health').textContent='This preview does not connect, capture or send data.';return;}
 const {queue=[],lastError='',ownerId,captureHealth='',historyHealth='',lastSyncedAt,theme,directExpiresAt,pairedOrigin,delivery}=await chrome.storage.local.get(['queue','lastError','ownerId','captureHealth','historyHealth','lastSyncedAt','theme','directExpiresAt','pairedOrigin','delivery']);
 const summary=queueSummary(queue,ownerId,pairedOrigin),held=summary.held,uploading=delivery?.active&&delivery.ownerId===ownerId&&delivery.origin===pairedOrigin&&Date.now()-delivery.startedAt<60000;
 document.documentElement.dataset.theme=theme==='light'?'light':theme==='dark'?'dark':matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light';
 $('connection').textContent=ownerId?'Paired workspace':'Pairing needed';$('status').textContent=(/receiving end|context invalidated/i.test(lastError)?'Orbit’s page connection is unavailable. Check this extension’s website access, then reload the Orbit tab.':lastError)||(!ownerId?'Pair with your signed-in workspace to enable capture.':summary.total?`${uploading?'Syncing':'Waiting to sync'} · ${summary.message}`:lastSyncedAt?'Queue clear · last relay '+new Date(lastSyncedAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):directExpiresAt>Date.now()?'Direct backend paired · Orbit’s page can close':'Pair this version once to enable direct syncing');$('capture-health').textContent=[held?`${held} earlier captures retained for their original workspace. New captures sync separately.`:'',captureHealth,historyHealth.replace(/^Queued (\d+) recent attempts and (\d+) source snapshots\./,'Last history scan: $1 submissions, $2 source snapshots.')].filter(Boolean).join(' · ')||'Editor replay is optional; submissions are captured on supported problem pages.';$('status').parentElement.dataset.health=lastError?'error':summary.total?'pending':ownerId?'ready':'pending';if(lastError&&!recording&&!busy)state('uncertain');
}
async function action(type,payload){busy=true;state('thinking');try{const result=await chrome.runtime.sendMessage({type,...payload});if(result?.ok===false)throw new Error(result.error||'Connection needs attention.');await status();state('helping');return result;}catch(e){$('status').textContent=e.message;state('uncertain');return null;}finally{busy=false;}}
$('question-form').onsubmit=async e=>{e.preventDefault();if(!available)return;const result=await action('coach',{payload:{question:$('question').value}});if(result?.ok)window.close();};
$('sync').onclick=()=>action('flush');$('reconnect').onclick=()=>action('reconnect');
if(available){
 const saved=await chrome.storage.local.get(['replayEnabled','workspaceTarget']);$('replay-enabled').checked=Boolean(saved.replayEnabled);$('workspace-target').value=saved.workspaceTarget==='published'?'hosted':saved.workspaceTarget||'local';
 $('replay-enabled').onchange=async()=>{await chrome.storage.local.set({replayEnabled:$('replay-enabled').checked});await status();idle();};
 $('workspace-target').onchange=()=>action('workspace-target',{target:$('workspace-target').value});
 chrome.storage.onChanged.addListener(()=>status());
}else{for(const id of ['coach','sync','reconnect','replay-enabled','workspace-target'])$(id).disabled=true;}
idle();await status();window.addEventListener('pagehide',()=>{clearTimeout(restTimer);clearTimeout(reactionTimer);rig?.dispose();});
