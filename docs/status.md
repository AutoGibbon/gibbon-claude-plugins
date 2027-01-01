# Status

Primes a fresh session to continue the work in progress. When work moves on, revise the whole file: replace outdated
lines, don't append. History is in git.

## Focus

voice-buddy: make Rocky a sidekick who watches the work and reacts in his own way, in a form that works for other
characters too. The user wants steady improvement, one change at a time, each one measured.

Read [`evals/voice-buddy/README.md`](../evals/voice-buddy/README.md) first. It holds how to score, the results, what was
tried and failed, and the "Next round" list.

## Next

Add a post-processing layer that works on the generated line before it goes to the ElevenLabs API. Nothing is designed
or built. The user hasn't said what it should do to the line, so settle that with them first.

Where it fits, in [`voice_buddy.py`](../plugins/voice-buddy/scripts/voice_buddy.py):

- `write_line` cleans the model's reply in `finish`: `tidy` strips markdown and extra voice tags and cuts long lines, then
  `end_questions` adds the character's `question_word`.
- `speech_request` puts a random `line_prefix` before the line and builds the ElevenLabs request body. `clip` sends it.
  Both also handle `sample_line` and `permission_lines`, whose audio is cached under a hash of that body.
- `score.py` scores what `write_line` returns, with voice tags removed. A layer placed after `write_line` isn't scored.

After that: item 1 of "Next round", lines about requests that claim a cause or result the user never mentioned.

## Decided by the user

- DeepSeek stays the writer model. Haiku was tried.
- One bundled character, Rocky. No talk mode, and no second character unless it helps the work.
- "Desk buddy" stays in the rubric.
