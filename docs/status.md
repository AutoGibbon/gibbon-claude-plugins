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

After that: item 1 of "Next round", lines about requests that claim a cause or result the user never mentioned.

## Decided by the user

- DeepSeek stays the writer model. Haiku was tried.
- One bundled character, Rocky. No talk mode, and no second character unless it helps the work.
- "Desk buddy" stays in the rubric.
