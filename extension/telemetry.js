(async () => {
  const {editBetween} = await import(chrome.runtime.getURL('shared/replay.mjs'));
  const {createProblemClock} = await import(chrome.runtime.getURL('shared/problem-clock.mjs'));
  const clock = createProblemClock();
  let settings = {}, state = null, running = false, missingProblemNotice = false;
  let cachedContext = null, contextUrl = '';
  function context(refresh = false) {
    if (refresh || contextUrl !== location.href) {
      contextUrl = location.href;
      const c = globalThis.OrbitProblemContext.read();
      cachedContext = c ? {provider: c.provider, problemUrl: c.problemUrl, title: c.title} : null;
    }
    return cachedContext;
  }
  const inEditor = target => Boolean(target?.closest?.('.monaco-editor,textarea[name="source"],textarea#source,.CodeMirror'));
  const inProblem = target => inEditor(target) || Boolean(target?.closest?.('[data-track-load="description_content"],.problem-statement,[data-e2e-locator*="testcase"],[data-e2e-locator*="test-result"],.testcase-input'));
  function update(at = performance.now(), refresh = false) {
    const c = context(refresh);
    clock.update(at, {problem: c?.problemUrl || '', foreground: !document.hidden && document.hasFocus(), editorFocused: inEditor(document.activeElement)});
    return c;
  }
  function interact(event) {
    const target = event.target;
    const button = target?.closest?.('button,input[type=submit]');
    const pageScroll = event.type === 'scroll' && [document, document.scrollingElement, document.body].includes(target);
    if (!inProblem(target) && !pageScroll && !(button && /^(run|submit|test)(\s|$)/i.test((button.textContent || button.value || '').trim()))) return;
    const at = performance.now(); update(at); clock.interact(at, inEditor(target));
  }
  for (const type of ['keydown', 'input', 'pointerdown', 'scroll']) document.addEventListener(type, interact, true);
  for (const type of ['focusin', 'focusout', 'visibilitychange']) document.addEventListener(type, () => update(), true);
  for (const type of ['blur', 'focus']) window.addEventListener(type, () => update());
  async function editor() {
    const textarea = document.querySelector('textarea[name="source"],textarea#source');
    if (textarea) return {code: String(textarea.value).length > 100000 ? null : String(textarea.value), language: document.querySelector('select[name="programTypeId"] option:checked')?.textContent || 'Unknown'};
    const requestId = crypto.randomUUID();
    return new Promise(resolve => {
      const listener = e => {
        if (e.source !== window || e.origin !== location.origin || e.data?.channel !== 'orbit-editor-response' || e.data.requestId !== requestId) return;
        clearTimeout(timeout); window.removeEventListener('message', listener); resolve(e.data);
      };
      const timeout = setTimeout(() => {window.removeEventListener('message', listener); resolve({code: null});}, 1000);
      window.addEventListener('message', listener);
      window.postMessage({channel: 'orbit-editor-request', requestId, purpose: 'replay'}, location.origin);
    });
  }
  async function pulse(marker = false) {
    if (running) return;
    running = true;
    // Sample at the event time, before asynchronous settings/editor reads.
    const now = Date.now(), tick = performance.now(), c = update(tick, true), sample = clock.sample(tick);
    try {
      const previousOwner = settings.ownerId;
      settings = await chrome.runtime.sendMessage({type: 'capture-settings'});
      if (previousOwner && previousOwner !== settings?.ownerId) {
        clock.update(performance.now(), {problem: '', foreground: false, editorFocused: false});
        sample.activeMs = sample.engagedMs = 0;
      }
      if (!settings?.ownerId) return;
      if (!c) {
        if (location.hostname === 'codeforces.com' && /^\/problemset\/submit\/?$/.test(location.pathname) && !missingProblemNotice) {
          await chrome.storage.local.set({captureHealth:'Choose a valid Codeforces problem code, such as 1855B, in the Submit form to start recording.'});
          missingProblemNotice = true;
        }
        return;
      }
      missingProblemNotice = false;
      if (!state || state.problemUrl !== c.problemUrl || now - state.lastAt > 30 * 60000 || state.ownerId !== settings.ownerId) state = {...c, ownerId: settings.ownerId, episodeId: crypto.randomUUID(), sequence: 0, code: null, lastAt: now};
      window.postMessage({channel: 'orbit-replay-state', episodeId: state.episodeId, problemUrl: state.problemUrl}, location.origin);
      // Replay is optional; timing itself never needs to read editor source.
      const result = settings.replayEnabled ? await editor() : {code: null, language: 'Unknown'};
      const available = result.code !== null && result.code !== undefined;
      const changed = available && state.code !== result.code;
      if (!changed && !sample.activeMs && !sample.engagedMs && !marker) return;
      const checkpoint = available && settings.replayEnabled && (state.code === null || state.sequence % 60 === 0);
      const kind = checkpoint ? 'checkpoint' : settings.replayEnabled && changed ? 'edit' : marker ? 'submission_marker' : 'focus';
      const payload = checkpoint ? {code: result.code} : settings.replayEnabled && changed ? editBetween(state.code, result.code, state.sequence - 1) : {};
      const event = {...c, eventId: crypto.randomUUID(), deviceId: settings.deviceId, episodeId: state.episodeId, sequence: state.sequence, occurredAt: new Date(now).toISOString(), language: result.language || 'Unknown', ...sample, kind, payload};
      const response = await chrome.runtime.sendMessage({type: 'editor-event', payload: event});
      if (!response?.ok) {state.code = null; await chrome.storage.local.set({captureHealth: response?.error || 'Activity capture paused.'}); return;}
      if (available) state.code = result.code;
      state.sequence++; state.lastAt = now;
      await chrome.storage.local.set({captureHealth: settings.replayEnabled && !available ? 'Problem activity captured; editor replay has a gap.' : 'Automatic problem activity enabled' + (settings.replayEnabled ? ' · replay on' : ' · replay off'), lastEditorCapture: event.occurredAt});
    } catch (e) {try {await chrome.storage.local.set({captureHealth: String(e.message || e)});} catch { /* Extension was reloaded. */ }}
    finally {running = false;}
  }
  document.addEventListener('click', event => {
    const button = event.target?.closest?.('button,input[type=submit]');
    if (button && /submit/i.test(button.textContent || button.value || '')) void pulse(true);
  }, true);
  window.addEventListener('message', e => {
    if (e.source !== window || e.origin !== location.origin || e.data?.channel !== 'orbit-platform') return;
    if (e.data.type === 'submitting') void pulse(true);
    if (e.data.type === 'verdict' && /^(accepted|ok)$/i.test(e.data.payload?.verdict || '') && e.data.payload?.problemUrl === context()?.problemUrl) clock.accepted(performance.now());
  });
  update(); setInterval(() => void pulse(), 5000); void pulse();
})();
