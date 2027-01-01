# Delegation review

Compares weatherMod sessions before and after gibbon 0.6.33 and 0.6.34, to decide whether to keep, change or remove the
delegation rule and the checkpoint skill. The first review, on 2027-01-01, [kept both](#first-review-2027-01-01). Review
again once about five weatherMod sessions have run on 0.6.37 or later.

## What changed

- **Delegating** (0.6.34, `386340f`): the [session routine](../plugins/gibbon/skills/project-scaffold/session_routine.md)
  has Claude give agreed builds and large test-log analysis to one background subagent without asking first.
- **Checkpoints** (0.6.33, `291c2d4`): [`gibbon:checkpoint`](../plugins/gibbon/skills/checkpoint/SKILL.md) saves
  unrecorded work mid-batch so the user can `/clear` or `/compact`. The routine suggests it from about 120k tokens.
- **weatherMod** (`3fcfb558` in that repo): `CLAUDE.md` no longer says to ask before starting an agent.
- **weatherMod's test skills** (`ee9c3348` in that repo): `test-setup` and `test-writeup` say which steps a subagent does
  and which stay in the main session.

The aim is a main session that talks to the user, decides and checks, and stays small. Before this, most context growth
came from long stretches where Claude read, built or analysed alone after a "yes, build" or "test 200 complete".

## Baseline

The last 30 weatherMod sessions before the change, 2026-12-28 to 2026-12-30:

| Measure | Before | Hoped for |
| --- | --- | --- |
| Median peak context | 228k | under 150k |
| Highest peak context | 456k | under 250k |
| Growth from stretches of 40k or more | 72% | well down |
| Agents other than wrap-up's cold read | 1 of 19 | one per large build or log analysis |
| Context added per `test-setup` run, median of 9 | 48k | well down |
| Context added per `test-writeup` run, median of 12 | 80k | well down |
| Usage per session, agents included | 1.45 | no target: checkpoints make sessions shorter |
| Usage per commit, agents included | 0.27 | not much above 0.27 |

The "Hoped for" figures are Claude's, not limits the user set.

One earlier session, `ad9128fe` on 2026-12-23, shows the risk: 17 agents, usage per commit of 1.23, and a main context
that still peaked at 369k.

## First review, 2027-01-01

**Decision:** keep delegation and checkpoints. The user found that delegating kept the main session on the discussion
while the work ran in the background. Nothing had to be redone, and the user rarely had to repeat anything. This overrides
the "main is no smaller" rule under [Deciding](#deciding).

The 13 weatherMod sessions from 2026-12-30 12:23 to 2027-01-01 that peaked above 100k:

| Measure | Before | Since |
| --- | --- | --- |
| Median peak context | 228k | 235k |
| Highest peak context | 456k | 307k |
| Growth from stretches of 40k or more | 72% | 51% |
| Sessions using agents other than wrap-up's cold read | not counted | 9 of 13 |
| Context added per `test-setup` run, median | 48k | 55k, 1 run |
| Context added per `test-writeup` run, median | 80k | 77k, 3 runs |
| Usage per session, agents included | 1.45 | 3.17, 57% of it agents |
| Usage per commit, agents included | 0.27 | 0.44 |

Much of this period was one large planner build, so the usage figures may not be typical.

- **Log analysis:** the three stretches that grew most, by 109k to 184k, were the main session analysing test or play
  results itself. weatherMod's `test-writeup` skill has listed the signs that call for a subagent since `b8832349`, which
  came after one of the three.
- **Checkpoints:** Claude suggested 2 of the 10 that ran, and the user raised the rest. 0.6.37 has Claude end the reply
  that reports a finished step with the suggestion.
- **Agent size:** the two costliest agents peaked at 370k and 506k.
  - The 506k agent did three builds in turn: Seasons detection, its snow, then its temperature drift. 0.6.37 gives each
    separate build a new agent.
  - The 370k agent built and tuned the planner's disturbances. It had read over 200k before its first edit, and a second
    agent would have needed most of the same code, so builds like this stay whole.

## How to measure

Session logs are in `~/.claude/projects/e--Tools-mods-crimson-desert-weatherMod/`: one `<session>.jsonl` each, with its
agents' logs under `<session>/subagents/`. Parse them with a script; they are too large to read. To match the baseline:

- **Context:** `input_tokens` + `cache_read_input_tokens` + `cache_creation_input_tokens` of an assistant message. Skip
  `isSidechain` lines, and count each message id once, because a message is logged over several lines.
- **Stretch:** context growth between two messages the user typed, ignoring growth below 44k, where sessions start.
  Leave out slash commands and task notifications.
- **Usage:** in millions, cache reads x 0.1 + (input + cache writes) x 2 + output x 5. The weights are rough, so use it
  only to compare sessions.
- **Commits:** tool calls containing `git commit`, a rough stand-in for work done.

## Questions to answer

1. Did Claude delegate without being reminded, and before reading any source?
2. Did the main session stay small, or did it re-read the code after the agent reported?
3. What had to be redone because an agent misunderstood, or because the main session knew too little about the code?
4. Were checkpoints suggested at useful moments, and was anything lost after a `/clear`?
5. Did the user feel further from the work, or have to repeat things?

The logs answer 1 and 2. Ask the user about 3 to 5.

## Deciding

- **Agents weren't used:** strengthen the rule's wording before judging the idea.
- **Main is smaller and usage per commit is similar:** keep it.
- **Main is smaller but usage is well up:** try Sonnet for log analysis, or raise the 15-call threshold.
- **Main is no smaller, or rework is common:** remove the Delegating rule. Judge checkpoints separately, since they work
  without it.
