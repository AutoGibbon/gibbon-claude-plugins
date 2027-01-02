# Status

Primes a fresh session to continue the work in progress. When work moves on, revise the whole file: replace outdated
lines, don't append. History is in git.

## Focus

voice-buddy: make Rocky a sidekick who watches the work and reacts in his own way, in a form that works for other
characters too. The user wants steady improvement, one change at a time, each one measured.

Read [`evals/voice-buddy/README.md`](../evals/voice-buddy/README.md) first. It holds how to score, the results, what was
tried and failed, and the "Next round" list.

## Next

The user is trying the post-processing layer (0.16.0) in real sessions. Adjust it to what they report. The log,
`~/.claude/voice-buddy/cache/voice-buddy.log`, holds each line as it was sent to ElevenLabs, without the prefix.
`openrouter-requests.log` beside it holds the full body of each request to the writer model (0.17.0).

- `inflect` in [`voice_buddy.py`](../plugins/voice-buddy/scripts/voice_buddy.py) respells a line after `write_line` and
  before `clip`, to steer how ElevenLabs says it. `score.py` scores the line before this step.
- Its rules come from 15 lines the user worked by ear in
  [`delivery-lines.txt`](../evals/voice-buddy/delivery-lines.txt), with their notes on what worked and failed.
- Rocky has a new voice on `eleven_v3`, with settings the user chose.

Rocky also sees his own last five lines at the end of his system prompt, set by `recent_lines` in his file. The user
asked that the prompt say nothing about how to use them. If he starts copying them in real sessions, look up current
guidance on earlier output in system prompts, as the user suggested.

At the end of a turn he also gets a summary of the user's last message, from a second Haiku call that runs beside the
first (`request_behind`). The user wants to see how his lines change with that context.

One line of any kind is made and played at a time across all sessions (0.18.1). `claim_line` holds off the others until
it ends or is dropped, and they stay unspoken. Questions and permission prompts ignore the cooldown but not the claim.

In about 15% of his finished-turn lines and welcomes Rocky daydreams: he talks about his own life instead of the work
(`daydream_chance`, 0.19.0). In about another 13% he says whatever is on his mind, about the work or not
(`freespeech_chance`). The log marks these lines `daydream` and `free speech`. The user wants him free to think out loud
or talk as himself, and not about the work, even when something failed. Watch for repeated props, above all rope, which
comes from his sample lines.

`/voice-buddy:talk` is back (0.20.0): a terminal window to chat with Rocky, which the user wants for passing the time
during builds. Chat replies use `TALK_RULES` and stay out of his recent lines. They hold the claim while they play.

After that: item 1 of "Next round", lines about requests that claim a cause or result the user never mentioned.

## Decided by the user

- DeepSeek stays the writer model. Haiku was tried.
- If the writer model fails, the line is skipped or the chat shows the error. No other model stands in for it.
- One bundled character, Rocky. No second character unless it helps the work.
- "Desk buddy" stays in the rubric.
