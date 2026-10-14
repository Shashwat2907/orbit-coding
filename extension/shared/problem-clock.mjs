// Only the supported problem page feeds this clock. No key values, mouse paths,
// screen images or activity in other tabs are recorded.
export function createProblemClock() {
  let problem = '', previous = null, foreground = false, editorFocused = false;
  let lastWork = -Infinity, lastEdit = -Infinity;
  let work = [], edit = [];
  function advance(at) {
    if (previous !== null && foreground && at > previous) {
      const workEnd = Math.min(at, lastWork + 60_000);
      const editEnd = Math.min(at, lastEdit + 60_000);
      if (workEnd > previous) work.push([previous, workEnd]);
      if (editorFocused && editEnd > previous) edit.push([previous, editEnd]);
    }
    previous = at;
    work = work.filter(([, end]) => end > at - 5000);
    edit = edit.filter(([, end]) => end > at - 5000);
  }
  return {
    update(at, state) {
      advance(at);
      if (problem !== state.problem) {
        problem = state.problem;
        work = []; edit = []; lastWork = lastEdit = -Infinity;
      }
      foreground = Boolean(problem && state.foreground);
      editorFocused = Boolean(state.editorFocused);
      // Returning to a tab does not renew an old idle allowance.
      if (!foreground) lastWork = lastEdit = -Infinity;
    },
    interact(at, inEditor = false) {
      advance(at);
      if (!foreground) return;
      lastWork = at;
      if (inEditor) {lastEdit = at; editorFocused = true;}
    },
    sample(at) {
      advance(at);
      const total = intervals => Math.round(intervals.reduce((sum, [start, end]) => sum + Math.max(0, end - Math.max(start, at - 5000)), 0));
      const result = {activeMs: total(edit), engagedMs: total(work)};
      work = []; edit = [];
      return result;
    },
    accepted(at) {
      advance(at);
      lastWork = lastEdit = -Infinity;
    },
  };
}
