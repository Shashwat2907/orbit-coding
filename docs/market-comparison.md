# Orbit: market comparison and delivery gaps

Research date: 11 October 2026. Sources are the products' own documentation. This is a feature comparison, not a claim about quality, market share, or competitors' internal architecture.

| Product | Documented offering | Common ground with Orbit | What Orbit still lacks |
| --- | --- | --- | --- |
| [Codolio](https://codolio.com/help-center/article/key-features-overview) | Multi-platform problem workspace, personal tags/notes, linked notes, custom/imported/shared sheets, company kits, portfolio, contest calendar and browser extension | Unified problem records, notes, companies, contests, profiles and extension capture | Broader providers; standalone and shared notes; collaborative/public sheets; company recency filters; upcoming-contest calendar; public verified profile cards and rich project showcases |
| [NeetCode Pro](https://neetcode.io/pro) | Courses, curated practice, progress, runnable test cases and intelligent hints | Roadmap, tracked practice, C++ editorial and contextual help | Professionally authored course/video library; an execution judge; independently validated reference solutions. Generated C++ is explicitly unexecuted |
| [Grind 75](https://www.techinterviewhandbook.org/grind75/) and its [FAQ](https://www.techinterviewhandbook.org/grind75/faq) | A customizable interview problem plan with ranked problems and topic coverage | Capacity-aware practice and curated roadmap | A polished independent problem-selection tool and complete interview syllabus coverage; Orbit currently follows your imported roadmap |
| [LeetCode Review](https://github.com/kunleihe/leetcode-review) | SM-2 spaced repetition for LeetCode review | Revision queue, recall checks and submission history | Difficulty/recall-rated interval scheduling. Orbit's explicit revision tasks are not an SM-2 implementation |
| [WakaTime](https://wakatime.com/faq) | Automatic programming time and activity dashboards | Automatic captured editor time | IDE/desktop-wide coverage, comprehensive language/project reports, and reading/thinking time. Orbit measures observed foreground activity on supported coding pages |

Codolio documents [on-demand profile refresh with a 15-minute cooldown](https://codolio.com/help-center/article/building-your-ultimate-portfolio-profile-tracker). Orbit's direct extension transport already accepts local captures without an open Orbit tab; that does not establish a working public deployment or complete historical source coverage.

## Product priorities

1. Reliable automatic evidence → exact attempt journal → actionable code changes → editable personal editorial → recall → confirmed learning → preserved schedule. These are the current fixes.
2. Ship the unfinished release requirements: production Postgres/authentication cutover, deployed background/device API, Sheets conflict-preserving mirroring, calendar and real notification verification, account isolation, exports and restoration verification. The active local runtime is still D1/R2; Supabase exists but is not the active runtime.
3. Add graded spaced repetition into existing revision capacity and proposals, then implement interview-ready public profile sharing with explicit privacy choices and rich development project evidence.
4. Extend contest/event planning and provider coverage only after source reliability is demonstrated. No invented aggregate readiness score or assertion that accepted means independently mastered.
5. Course production, a hosted judge, collaboration and social rankings remain separate scope decisions. They are not implicitly promised by this comparison.

## Company source update

The previous source described May 2022. [snehasishroy's repository](https://github.com/snehasishroy/leetcode-companywise-interview-questions) states a **12 July 2026** snapshot. We verified commit `e095c259cfd036e3ddb6886e84d7075c2faac477` (commit date 15 August 2026), extracted only canonical problem-slug/company-name facts from its all.csv files, and retained pinned per-company source links. Commit date is not the dataset's freshness date. The catalog has 3,398 problem slugs and 656 company directories. Company associations are community preparation context; current interview frequency is unverified.

The source has no declared redistribution license. No scraper, solutions, premium credentials, or frequency percentages are imported. Dataset rights and source permission must be settled before redistributing the dataset as part of a public commercial release; do not attribute the old catalog's MIT license to this new source.
