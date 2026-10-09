# Orbit design rationale

A study workspace, grounded in Shashwat's real tasks. The visual anchor is an expressive robot and a clear day agenda, not a decorative dashboard of statistics.

## Tokens
- Canvas #f5f6f8, surface #ffffff, ink #202631, muted #687382, action blue #315bd9, progress green #277568.
- Dark canvas #141922, surface #1c2430, ink #eef1f6, muted #a6b0bf, action blue #89a6ff.
- System sans (Apple SF on the user's devices), deliberate 14/16/20/32 type scale, comfortable 1.5 line height. Coding diffs alone use monospace.
- Spacing: 4/8/12/16/24/32/48. Controls 44px minimum. Surface radius 12; pills reserved for compact status.

## Layout
Sidebar provides five stable destinations. The page top contains global search and theme control. The next-action area is visually dominant; the agenda uses compact rows so actual work is visible. The right column provides contextual capacity and companion presence. On narrow screens, navigation becomes a bottom bar and contextual content stacks; all capabilities remain accessible.

## Interaction
Task rows open a consistent detail dialog. Primary actions appear with their outcome; destructive or schedule-wide actions show a preview. Cmd-K search routes directly to source context. Robot motion conveys attention or request state and stops with reduced-motion preference. The coach never obscures required task actions. Loading, failed saves, unavailable integrations, and stale records have explicit text and recovery actions.

## Prototype critique
Rejected a generic grid of uniform metric cards: it obscured the agenda and exaggerated statistics. Rejected cream/serif aesthetic: this is a precise coding workspace. Chose a restrained blue action color and native-feeling typography, with robot expression as the primary personality. Use real task descriptions and long titles during QA.
