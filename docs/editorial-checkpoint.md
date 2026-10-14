# Personal editorial checkpoint — 14 October 2026

The latest solve's journal now contains complete Brute, Better and captured C++
methods, concrete dry runs, an exchange argument and separate output/auxiliary
space bounds. The captured submission and personal editions are preserved.
The checkpoint does not establish correct generated editorials for every problem.

## Generation and repair behavior

The old generator accepted any nonempty C++ field, including `return "";` stubs.
New reviews require three ordered approaches and nonempty intuition, explanation,
trace and complexity fields. Conservative source checks reject placeholders,
unbalanced delimiters, missing functions, mismatched captured function name/arity,
unbounded signed decimal enumeration ranges and assigned-but-unread selection
variables. Actual submitted/previous failed code remains evidence, not a reference
to silently replace. Unresolved scratch corrections in traces are flagged.

These checks are not a C++ parser, compiler or correctness proof. A structurally
complete algorithm can still solve the wrong objective. During approved live
regeneration, the configured provider produced an overflowing integer enumeration
and a wrong greedy alternative: `(num=2,sum=3)` produced `21`, although `30` has
the larger squared-digit score. Other generated descriptions misattributed the
score to digit positions. Prompting and correction feedback alone did not make
this provider reliably correct. General generated references remain candidates.

Incomplete existing reviews are queued without requiring manual tracker entries.
One targeted repair endpoint runs only the selected attempt's analysis, under the
existing owner sync lease. It does not run profile, calendar or Sheets sync.
Existing personal editions are separate from generated reviews. A generation
identity check prevents a stale device from refreshing a newer draft. Superseded
repair errors do not remain attached to a newer generation. Unsent editorial and
correction drafts retain close protection; repair is disabled while editorial
edits are unsaved. Optional corrections are stored in the analysis job and sent
as evidence for its next generation.

Automatic retries retain their backoff. An explicit retry of a failed output can
run immediately but consumes the next retry, without resetting the count. Five
failed attempts remain the limit. Setup/quota/budget waits remain scheduled;
the existing daily analysis allowance still applies. Completed structurally
valid reviews are not all requeued just to upgrade their version number.

## Reviewed local reference, deliberately narrow scope

Added one reviewed reference for
[Maximize Sum of Squares of Digits](https://leetcode.com/problems/maximize-sum-of-squares-of-digits/).
It matches this problem identity and the captured greedy control flow, allowing
consistent local variable aliases. Different control flow, macros, signatures,
problem links or conflicting aliases cannot inherit this explanation. A matching
baseline with no previous captured source can be built locally before provider
setup or quota checks. This path consumes no AI request and remains available
without AI consent. Later semantic comparisons still use general analysis.

The reference contains:

- String-based exhaustive enumeration, comparing score and then value. It is
  educational for tiny inputs, infeasible at full constraints, and does not use
  an artificial digit cutoff to return false impossibility.
- A pre-sized output with `min(9,remaining)` per position. Trailing digits can
  be zero. The exchange `2(a−b)+2 > 0` explains concentration; descending order
  explains tie-breaking separately.
- The exact captured source, preserved byte-for-byte. Its trace explains
  `temp >= 10`, a remainder of 9, and the final failed `while(n--)` evaluation.

The journal labels this as a reviewed local reference and links its statement.
This is a one-problem fallback, not a universal free reasoning service or general
code grader. No new provider, credential, remote access or execution sandbox was
introduced. Normal Orbit analysis does not execute reference code.

## Verification

- **234 tests pass**, including generation rejection before publication, personal
  edition preservation, targeted job selection, cross-problem rejection, lease
  conflicts, stale generations, quota waits, retry limits and provider-free baseline
  generation. Test records remain isolated from the owner's practice history.
- All three reviewed C++ methods compile in a platform-style C++17 harness and
  agree with an independent numeric enumeration oracle for all 57 `(num,sum)`
  pairs with `num=1..3` and `sum=1..9*num+1`. Linear methods also pass four cases
  with 200,000 output positions, checking feasibility, length, digit sum,
  descending order and at most one partial digit. These tests do not constitute
  a general grader or exhaustive execution over full constraints.
- Typecheck, production build and focused new-source lint pass. Established
  component/server lint findings remain; whole-repository lint is not clean.
  The unused-code audit has no unreachable authored files; React DOM remains a
  framework dependency.
- Authenticated preview: the corrected review persists after closing/reopening;
  all three code blocks render. Unsaved editor changes disable generation and
  trigger the close guard. Desktop, 820px tablet and 390px phone layouts have no
  page/editorial horizontal overflow. Physical mobile devices are not verified.
- Screenshots remain local and ignored by Git in `outputs/editorial-checkpoint/`.

Auto-review initially blocked sending the private submission/context to Gemini.
The user explicitly approved that exact repair; live regeneration then proceeded.
No secrets were read or printed. Real generated review writes were authorized;
no synthetic learning completions, source-sheet changes, roadmap approvals,
deployment or database migration were performed. Runtime remains D1/R2.

## Skills and layout decisions

Read **STE** and **better-ui** in the attached read-only skills folder. Kept the
restored palette, density and controls. Distinguished reviewed references,
generated candidates and the user's actual source. Optional correction controls
are collapsed and touch-sized. No unrelated character/voice motion was changed.

| Severity | Location | Before | After | Why |
| --- | --- | --- | --- | --- |
| HIGH | `app/workspace.css:183` | Editorial's sticky toolbar covered the journal's sticky title/close row during reading | Toolbar stays in normal flow; journal header remains visible | Essential context and close controls must remain reachable |
| LOW | `components/PersonalEditorial.tsx` | A disabled Save action occupied the footer of a pristine read-only draft | Preview Save appears when there are unsaved changes | Show actions where they can be used; editing still retains Save |

Approve for the inspected local editorial layouts. Generated-reference semantic
correctness outside the reviewed match is not covered by this UI approval.

Next checkpoint: voice pause detection and audio-driven speaking/listening motion.
Broadening the reviewed reference library or adding an isolated general C++ grader
remains future work, distinct from this one-problem fallback.
