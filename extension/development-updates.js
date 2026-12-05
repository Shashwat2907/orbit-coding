const alarmName = 'orbit-development-update';
const platformPatterns = ['https://leetcode.com/*', 'https://codeforces.com/*'];

// Checks only a local packaged JSON marker. Never fetches or evaluates remote code.
// Open coding tabs defer updates so recording, calls and drafts stay intact.
export function startDevelopmentUpdates({revision, idle, api = chrome, request = fetch}) {
  let checking = false;
  async function check() {
    if (checking || !idle()) return;
    checking = true;
    try {
      const response = await request(api.runtime.getURL('development-build.json'), {cache:'no-store'});
      if (!response.ok) return;
      const marker = await response.json();
      if (marker.schema !== 1 || !/^[a-f0-9]{64}$/.test(marker.revision) || marker.revision === revision) return;
      // Fail closed when the browser cannot establish that extension UI is idle.
      if (!api.runtime.getContexts) return;
      if ((await api.runtime.getContexts({contextTypes:['POPUP']})).length) return;
      if ((await api.tabs.query({url:platformPatterns})).length) return;
      if (!idle()) return;
      api.runtime.reload();
    } catch { /* Missing/partial build or a closed browser: retry next minute. */ }
    finally { checking = false; }
  }
  void api.alarms.create(alarmName, {periodInMinutes:1});
  api.alarms.onAlarm.addListener(alarm => { if (alarm.name === alarmName) void check(); });
  void check();
  return check;
}
