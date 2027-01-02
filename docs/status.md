# Status

Primes a fresh session to continue the work in progress. When work moves on, revise the whole file: replace outdated
lines, don't append. History is in git.

## Focus

voice-buddy: rebuild Rocky as someone who has a life of his own. The user called the present Rocky (0.20.2) dull and
"almost soulless. He just repeats with less words." They want "unabashed purpose and drive akin to a 5-year-old who is
determined that the pile of mud he's playing with is the best thing ever". He no longer has to tell the user what
happened in the work: "Let a character BE." They also want him to use more voice tags.

The work so far is in [`evals/voice-buddy/rebuild/`](../evals/voice-buddy/rebuild/README.md). Read its README first.
Nothing in the plugin has changed for the rebuild.

## Next

**Waiting on the user:** whether to go ahead with this plan, proposed on 2 January 2027 and not yet answered.

1. **Listening test.** Play a few lines the user picked in
   [`bolt-lines.md`](../evals/voice-buddy/rebuild/bolt-lines.md) at stability 1.0 and 0.5, with and without `[dry]` in
   `line_prefix`. It spends ElevenLabs credit. `research-tags.md` lists what else only the ear can settle.
2. **Write the other seven projects** in [`projects.md`](../evals/voice-buddy/rebuild/projects.md) as finished lines,
   guided by the user's picks.
3. **Build it into the plugin.**
   - Project lines are written ahead and played in order, and the plugin saves where he is up to.
   - DeepSeek writes the one-offs in between, from `scenarios.md`, with a prompt based on `merge/system-c2.txt`.
   - He sees neither the work summary nor his recent lines. Dropping `recent_lines` reverses the user's earlier choice,
     so get a clear yes.
   - Questions and permission prompts still say that the user is needed.
   - `research-tags.md` lists the code changes that tags need.
4. **Replace the scoring.** `rubric.md` rewards accurate reports, and `evidence/rocky.md` is wrong about "question?",
   idioms and punchlines, so both mark livelier lines down.

**Don't show the user the stories.** They said that a listener who has already seen them defeats the point. They have read
all of The Leftover Bolt, so use that one for tests. Don't quote or summarise the others to them, and don't ask them to
approve new ones.

Proposed for new stories, not yet agreed: each plays once, at about 6 story lines a day. When two unplayed ones are left,
the plugin has Opus write another in the background and a second call check it. The user reacts to what they hear.

**Also open:** the user set a low cooldown, `min_turn_seconds` 10 and `return_after_seconds` 300 on 2 January to collect
real lines from 0.20.2, and planned an analysis at the end of the day. Ask whether it is still wanted. The lines are in
`~/.claude/voice-buddy/cache/voice-buddy.log`, and the prompts in `openrouter-requests.log` beside it, which starts over
past 1 MB.

## How 0.20.2 works

- `inflect` in [`voice_buddy.py`](../plugins/voice-buddy/scripts/voice_buddy.py) respells a line after `write_line` and
  before `clip`, to steer how ElevenLabs says it. Its rules come from 15 lines the user worked by ear in
  [`delivery-lines.txt`](../evals/voice-buddy/delivery-lines.txt), with their notes on what worked and failed.
- Rocky's voice is on `eleven_v3`, with settings the user chose.
- One line of any kind is made and played at a time across all sessions. `claim_line` holds off the others until it ends
  or is dropped, and they stay unspoken. Questions and permission prompts ignore the cooldown but not the claim.
- Finished-turn lines and welcomes are 30% daydream, 30% free speech and 40% about the work (`daydream_chance` 0.3,
  `freespeech_chance` 0.43: rolled separately, and a daydream wins ties).
- Since 0.20.2, daydreams and free speech after a user's message say that the user spoke, not Claude. Rocky had said
  "Robot asked. You wait." about the user's own question.
- `/voice-buddy:talk` opens a terminal window to chat with Rocky, for passing the time during builds. Replies use
  `TALK_RULES`, stay out of his recent lines and hold the claim while they play.

## Decided by the user

- He need not report what happened in the work.
- The book and the film are equal sources for Rocky.
- DeepSeek stays the writer model. Haiku was tried. Having project lines written ahead by a stronger model is proposed.
- If the writer model fails, the line is skipped or the chat shows the error. No other model stands in for it.
- One bundled character, Rocky. No second character unless it helps the work.
- "Desk buddy" stays in the rubric.
