# Status

Primes a fresh session to continue the work in progress. When work moves on, revise the whole file: replace outdated
lines, don't append. History is in git.

## Focus

voice-buddy: rebuild Rocky as someone who has a life of his own. The user called the present Rocky (0.20.2) dull and
"almost soulless. He just repeats with less words." They want "unabashed purpose and drive akin to a 5-year-old who is
determined that the pile of mud he's playing with is the best thing ever". He no longer has to tell the user what
happened in the work: "Let a character BE." They also want him to use more voice tags.

0.21.0 is the rebuild, and the user is living with it for a few days from 2 January 2027. The research, tests and
findings are in [`evals/voice-buddy/rebuild/`](../evals/voice-buddy/rebuild/README.md).

## Next

Ask the user how he sounds, and adjust him to that. Then the two parts they agreed should wait:

1. **New stories.** Have Opus write the next one in the background when two unplayed ones are left, and a second call
   reject it if it is dull, hard to follow or too close to an old one. Feed the user's reactions to the writer. The 96
   lines last about 16 days at 6 a day.
2. **Replace the scoring.** `rubric.md` rewards accurate reports, and `evidence/rocky.md` is wrong about "question?",
   idioms and punchlines, so both mark livelier lines down.

Not done: in `/voice-buddy:talk`, Rocky knows nothing of the story he is telling.

**Don't show the user the stories.** They said that a listener who has already seen them defeats the point. They have read
all of The Leftover Bolt, so use that one for tests. Don't quote or summarise the others to them, and don't ask them to
approve new ones.

The stories are in `plugins/voice-buddy/characters/rocky.life.json`.

The user also planned an analysis of real lines from 0.20.2, which the rebuild has overtaken. They had set
`min_turn_seconds` 10, `return_after_seconds` 300 and a 45-second cooldown for it, so he speaks often.

## How 0.21.0 works

- On welcomes and finished turns Rocky speaks from `rocky.life.json`, and nothing about the user's work is read.
  `life_line` in [`voice_buddy.py`](../plugins/voice-buddy/scripts/voice_buddy.py) picks: an opening after 4 hours away,
  else the next story line if fewer than 6 were told today and the last was half an hour ago, else a one-off.
- Story lines are finished text by Opus. DeepSeek writes one-offs from a fact, a move, a feeling and a length.
- `~/.claude/voice-buddy/progress/rocky.json` holds how far he has got. It is saved only when a line plays.
- Questions still go through Haiku and `LINE_RULES`, and permission prompts use `permission_lines`.
- `inflect` respells DeepSeek's lines and not story lines. Its rules come from 15 lines the user worked by ear in
  [`delivery-lines.txt`](../evals/voice-buddy/delivery-lines.txt), under the old voice settings.
- `daydream_chance`, `freespeech_chance` and `recent_lines` still work, but no bundled character uses them.
- One line of any kind is made and played at a time across all sessions. `claim_line` holds off the others until it ends
  or is dropped, and they stay unspoken. Questions and permission prompts ignore the cooldown but not the claim.

## Decided by the user

- He need not report what happened in the work.
- The book and the film are equal sources for Rocky.
- Story lines are written ahead by Opus. DeepSeek stays the writer model for everything else. Haiku was tried.
- He sees neither the user's work nor his own recent lines.
- If the writer model fails, the line is skipped or the chat shows the error. No other model stands in for it.
- One bundled character, Rocky. No second character unless it helps the work.
- "Desk buddy" stays in the rubric.
