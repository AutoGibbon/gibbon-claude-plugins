# Labels for results and decisions

The gibbon session routine labels each recorded result or decision by where it came from, so that a later session can
tell what the user asked for or judged from what Claude worked out. Read this before changing the labels, or when
Claude still treats a past result as more binding than it is. Introduced in gibbon 0.6.27.

## What it does

[The session routine](../plugins/gibbon/skills/project-scaffold/session_routine.md) defines five labels, Goal, Liked,
Tolerated, Worked out and Constraint, which replace "accepted" in docs and state files. Three rules support them:

- **Using a past result:** Claude reads the source and tells the user what they saw and said before holding the result
  against an idea or calling a figure a target.
- **Wrap-up:** [the skill](../plugins/gibbon/skills/wrap-up/SKILL.md) never cuts a goal and leaves only a figure derived
  from it, and records the user's words apart from Claude's figures.
- **Test write-up:** a project's own write-up skill records what the user judged, where, and their words. This rule is in
  weatherMod's `test-writeup` skill, not in the plugin.

## The problem it addresses

Claude held on to "accepted" results that were half right or beside the point. The word covered a look the user liked, a
flaw they put up with, a plan they approved, and any figure recorded nearby.

The case that prompted the change, in weatherMod on 2026-12-19 (commits are weatherMod's):

1. The user agreed a goal: the thin outer edge of painted snow 100-200 m wide, as smooth as the game's own edge.
2. Claude worked out that the whole fade then needs about 400-700 m, and noted it in the design doc (`93b925a`).
3. The user judged the edge in test 118: "the blend is so smooth. well done". The write-up marked it "built and accepted"
   and relabelled 400-700 m as a **Constraint** (`d834c81`).
4. Wrap-up's cold read cut the repeated 100-200 m from that line. Only the derived figure was left (`40aa184`).
5. The next session called 400-700 m the design target the user had accepted, and the user approved a 320 m grid on that
   basis (`d924194`). The user then caught it from memory (`1d600c8`).

Earlier cases, after weatherMod's `CLAUDE.md` gained the rule "Accepted is not fixed" on 2026-12-14:

- **2026-12-15:** Claude listed a change to storms the user had accepted as a risk.
- **2026-12-18:** Claude protected "accepted fog". The user had judged its look and timing in a few places, never how
  often it appears.
- **2026-12-18:** Claude put off a better night-cooling rule, partly to protect the same fog.

## Why this fix

- **Labels apply when a result is written.** The earlier rule told Claude how to read "accepted", but the record had
  already lost what the user judged. That rule also covered looks only, not figures.
- **Constraint is limited to the user and the system.** weatherMod had dropped who/when tags in favour of the Constraint
  label, so nothing showed whether a limit was the user's or Claude's.
- **Old uses change only when their line is edited.** Relabelling them all at once would mean guessing what each meant.

## If it falls short

These labels are written guidance, as the rule that failed was. Find which step failed before changing them:

| What happens | Where to look |
| --- | --- |
| New docs still say "accepted", or label Claude's figure a Constraint | Writing. Add a `PostToolUse` hook that flags either word in newly added doc lines |
| Labels are right, but Claude still defends a Liked result | Reading. Tighten "Using a past result" |
| A goal disappears while its derived figure stays | Wrap-up's cold read |
| Old "accepted" lines keep causing it | Relabel that doc from its sources, with the user |
| Labels are right, but the user approved a figure without noticing | Proposals. Have Claude mark its own figures when it asks for approval |

**Sign of success:** the user no longer has to correct from memory what a past result meant.
