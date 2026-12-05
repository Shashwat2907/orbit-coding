// Isolated-world helper shared by submission capture and activity capture.
// A heading like "APPROACH" is never used as a problem's title.
(() => {
  function normalize(value) {
    return String(value || '').replace(/^\s*\d+[.)]\s*/, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  }
  function read() {
    const lc = location.pathname.match(/^\/problems\/([^/]+)/);
    let gym = location.pathname.startsWith('/gym/');
    let cf = location.pathname.match(/^\/(?:contest|gym)\/(\d+)\/(?:problem\/([A-Z0-9]+)|submit)/i) || location.pathname.match(/^\/problemset\/problem\/(\d+)\/([A-Z0-9]+)/i);
    if (location.hostname === 'codeforces.com' && /^\/problemset\/submit\/?$/.test(location.pathname)) {
      // This shared form has no problem identity in its URL. Read only its
      // explicit problem fields, never a previous page, heading or source code.
      const field = document.querySelector('input[name="submittedProblemCode"],select[name="submittedProblemCode"]');
      const selected = document.querySelector('select[name="submittedProblemIndex"]');
      const code = String(field?.value ?? selected?.value ?? '').trim().match(/^([1-9]\d{0,8})\s*([A-Z][A-Z0-9]{0,7})$/i);
      const contest = String(document.querySelector('input[name="contestId"]')?.value || '').trim();
      const index = String(selected?.value || '').trim();
      if (code) cf = code;
      else if (!field && /^[1-9]\d{0,8}$/.test(contest) && /^[A-Z0-9]{1,8}$/i.test(index)) cf = ['', contest, index];
      else return null;
      gym = Number(cf[1]) >= 100000;
    }
    if (location.hostname === 'codeforces.com' && !cf) {
      const submission = location.pathname.match(/\/(?:submission|submissions)\/(\d+)/);
      if (submission) {
        const link = document.querySelector(`tr[data-submission-id="${submission[1]}"] a[href*="/problem/"]`);
        try {const target = new URL(link?.href, location.href); if (target.hostname === 'codeforces.com') {cf = target.pathname.match(/^\/(?:contest|gym)\/(\d+)\/problem\/([A-Z0-9]+)/i) || target.pathname.match(/^\/problemset\/problem\/(\d+)\/([A-Z0-9]+)/i);gym = target.pathname.startsWith('/gym/');}} catch { /* No verified problem link in this submission row. */ }
      }
    }
    if (location.hostname === 'leetcode.com' && lc) {
      const slug = lc[1], problemUrl = 'https://leetcode.com/problems/' + slug + '/';
      const candidates = [document.querySelector('[data-cy="question-title"]')?.textContent,
        ...Array.from(document.querySelectorAll('a[href],h1')).filter(node => {
          if (node.tagName === 'H1') return true;
          try {return new URL(node.href, location.href).pathname.replace(/\/$/, '') === '/problems/' + slug;} catch {return false;}
        }).map(node => node.textContent),
        document.title?.replace(/\s*[-–|]\s*LeetCode.*$/i, '')];
      const title = candidates.find(text => normalize(text) === normalize(slug));
      const statement = title ? document.querySelector('[data-track-load="description_content"]')?.innerText?.trim().slice(0, 6000) : undefined;
      return {provider: 'leetcode', problemUrl, title: title?.trim().replace(/^\d+[.)]\s*/, '') || slug.replaceAll('-', ' '), statement};
    }
    if (location.hostname === 'codeforces.com' && cf) {
      const index = cf[2] || document.querySelector('select[name="submittedProblemIndex"]')?.value;
      if (!/^[A-Z0-9]{1,8}$/i.test(index || '')) return null;
      const title = document.querySelector('.problem-statement .title')?.textContent?.trim().replace(/^[A-Z0-9]+\.\s*/i, '');
      const statement = document.querySelector('.problem-statement')?.innerText?.trim().slice(0, 6000);
      return {provider: 'codeforces', problemUrl: gym ? `https://codeforces.com/gym/${cf[1]}/problem/${index.toUpperCase()}` : `https://codeforces.com/problemset/problem/${cf[1]}/${index.toUpperCase()}`, title: title || `${cf[1]}${index.toUpperCase()}`, statement};
    }
    return null;
  }
  globalThis.OrbitProblemContext = {read};
})();
