# voice-buddy

A desk buddy keeps you company in Claude Code and says a short line aloud, in the CLI and in VS Code. Rocky, the
bundled character, has a life of his own: he tells you about his projects, a line at a time, and not about your work.

| When | Line |
|---|---|
| You start a session, or come back to one after five minutes or more | Rocky: something from his own life. Without a life file: a welcome that remarks on your message |
| Claude finishes a turn of a minute or more | Rocky: something from his own life. Without a life file: the main thing Claude's reply says, or nothing if it is trivial |
| Claude asks a question | That Claude needs an answer, and what about |
| Claude has waited about six seconds for permission | One of the character's `permission_lines`, picked at random |

A character with a [life file](#life-files) speaks from that on welcomes and finished turns. Any other line, apart from
permission lines, is written in two steps. Haiku gives the gist in a dozen words or so,
without steps or details, then the model set by `writer_model` performs it as the character. When Claude finishes a
turn, a second Haiku call sums up your last message, so the character also knows what you asked for.

The plugin stays silent for subagents, for headless `claude -p` runs, and when Claude stops with background tasks still
running. One line is made and played at a time across all sessions. Anything that happens in the meantime, including a
question or permission prompt, gets no line.

## Requirements

- Python 3.10 or later, and `ffplay` (part of FFmpeg), both on `PATH`.
- `ELEVENLABS_API_KEY` in your environment. The key needs only Text to Speech access.
- To use OpenRouter models, `OPENROUTER_API_KEY` or `OPEN_ROUTER_API_KEY` in your environment.

## Commands

- `/voice-buddy:mute` toggles mute for every session; `/voice-buddy:mute on` and `off` set it.
- `/voice-buddy:volume 50` sets the volume, 0 to 100, and plays a sample. With no number it shows the volume.
- `/voice-buddy:model openai/gpt-6-luna` sets the model that writes the lines, after checking that OpenRouter has it.
  `/voice-buddy:model haiku` goes back to Haiku. With no ID it shows the current model.
- `/voice-buddy:character rocky` switches character. With no name it lists the characters available.
  `/voice-buddy:character rocky, rocky, my-character` has the plugin pick one of them at random for each line.
- `/voice-buddy:talk rocky` opens a terminal window where you chat with the character. With no name it picks one from
  your `character` setting.

## Talking to a character

Type in the chat window, and the character answers in text and aloud. Nothing you say there reaches your Claude Code
session, and the character can't see what Claude is working on.

- The character remembers the last ten exchanges, until you close the window or press Ctrl+C.
- While muted, replies are text only.
- Each reply starts the cooldown, so "finished" lines and welcomes hold off while you chat. Questions and permission
  prompts are still spoken, unless a reply is playing at that moment.
- On macOS and Linux the command prints what to run in a terminal instead of opening a window.

## Settings

The plugin creates `~/.claude/voice-buddy/config.json` when it first runs, and adds new settings to it after an update:

- `character`: the name of a character, or the full path of a character file. Give a list, such as
  `["rocky", "rocky", "my-character"]`, to have the plugin pick one at random for each line; a name listed twice comes
  up more often.
- `muted`: `true` or `false`.
- `volume`: 0 to 100.
- `min_turn_seconds`: no "finished" line for a turn shorter than this, 60 by default.
- `cooldown_seconds`: the least time between "finished" lines and welcomes across all sessions, 180 by default.
- `greeting`: `true` to have the character greet you when you send the first message of a session.
- `return_after_seconds`: the character welcomes you back when you send a message after Claude has been idle for this
  long, 300 by default. `0` turns it off.
- `max_characters`: the length of a line, voice tags included, 300 by default. A line up to 50 over is still spoken
  whole. A longer one is cut at its last full sentence.
- `writer_model`: the model that writes the lines. `haiku`, the default, uses your Claude Code sign-in. An ID with a
  slash, such as `openai/gpt-6-luna`, goes to OpenRouter. If that model fails or refuses, the line is skipped.
  Models that can't turn thinking off are slow, and may use up their tokens before writing anything.

Slash commands don't get a welcome. When you come back within the hour, the character hears how long
you were away about one time in four, and otherwise remarks on your message. After an hour or more it always hears.

Questions and permission prompts ignore these limits. They go unspoken only while another line is being made or played.

## Characters

A character is a Markdown file. Put yours in `~/.claude/voice-buddy/characters/`, where plugin updates leave it alone.
A file there replaces a bundled character of the same name; copy [`rocky.md`](characters/rocky.md) as a starting point.

One character is bundled: `rocky`, a blunt and excitable alien engineer. To give a character several
moods, copy its file once for each and list the copies in `character`.

- `voice_id` (required): the ElevenLabs voice ID.
- `name`: shown when you switch to the character.
- `model`: the ElevenLabs model ID, `eleven_v4_turbo` by default. Style tags such as `[excited]` need a v3 or v4 model.
- `stability`, `similarity_boost`: ElevenLabs voice settings, each 0 to 1.
- `line_prefix`: voice tags put before every line, such as `[robotic tone] [short pause]`. Give a list to have the
  plugin pick one at random for each line. `sample_line` and each permission line always get the same one.
- `tag_bank`: voice tags such as `[sighs], [breathy], [teasing]`. The character can use any of them, and any in the text below
  the frontmatter. The plugin suggests a few at random for each line, for variety, and removes tags found in neither place.
- `filter_preset_id`, `distance`, `environment_id`, `send_level`, `background_noise_id`: ElevenLabs audio effects, such
  as `filter_preset_id: low_quality_phone`. ElevenLabs lists the IDs at `GET /v1/audio-effects/catalog`. Set effects
  here even if you picked them on its website, because the plugin sends them with each line.
- `tags_per_line`: how many voice tags to use in a line, as a range such as `3-6` or a maximum such as `2`. `0` means
  none. The plugin removes any over the maximum. `line_prefix`, `sample_line` and permission lines don't count.
- `inflect_chance`: the share of lines, from 0 to 1, that the plugin respells to steer how ElevenLabs says them, with the
  same words. It puts one or two words in capitals, in whole (`LEAKS`) or from the last vowel sound (`agAIN`), lengthens
  some pauses before "No" and "but", and varies how `question_word` is said. It also joins repeated words
  (`FixedFixedFixed!`) in every line. Without this field, lines are sent as written. `sample_line` and permission lines
  never change.
- `exclaim_tags`: voice tags such as `[shout]`. The plugin puts one before the first exclamation in half of the lines it
  respells that have one and have no tag yet.
- `max_words`: the most words to ask for in a line. Without it, the writer is told `max_characters`.
- `question_word`: a word the plugin puts before every question mark, such as `question` for Rocky's "You ready,
  question?".
- `question_word_chance`: the share of questions that get `question_word`, from 0 to 1. All do without this field.
- `drop_words`: words the plugin cuts from every line a model writes, however drawn out: `oh` also cuts "Ohhh".
- `reminder`: a rule repeated after each request for a line about the character's own life, for one the model forgets.
- `rare_words`: words the character overuses, such as `[good]`. The plugin rules each one out of three lines in four,
  picked at random. Avoid phrases that share a word the character needs: ruling out "want to see" also cost Rocky "you
  want".
- `recent_lines`: how many of the character's own last lines to show the writer, at the end of its system prompt. Without
  it, or with `0`, the writer sees none. Each character has its own list, kept in
  `~/.claude/voice-buddy/cache/recent/<character>.json`. `sample_line` and permission lines aren't added to it.
- `daydream_chance`: the share of finished-turn lines and welcomes, from 0 to 1, in which the character talks
  about its own life instead of remarking on the news or your message, even when something failed or waits for you.
  Questions are never daydreams. Without this field, the character never daydreams.
- `freespeech_chance`: the share of finished-turn lines and welcomes, from 0 to 1, in which the character says whatever
  is on its mind, which may be about the work or not. A line picked for both this and `daydream_chance` is a daydream.
  Questions are never free speech. Without this field, the character never speaks freely.
- `calls_claude`: what the character calls Claude. Give a list, such as `[Robot, Robot, Helper]`, to have the plugin
  pick one at random for each line; a name listed twice comes up more often.
- `calls_user`: a name or list of names for you. The plugin has the character use one in about two lines out of five.
- `user_name_chance`: how often to use a `calls_user` name instead, from 0 to 1.
- `writer_model`: a model for this character, used instead of the one in `config.json`.
- `sample_line`: played when you set the volume.
- `permission_lines`: a list of lines.
- The text below the frontmatter describes the personality and speech style. Write `{claude}` where it names Claude, or
  `{Claude}` at the start of a sentence, and the plugin fills in the name picked for the line.
  Describe how the character greets you in a bullet starting `- Greeting:`, and how it welcomes you back in one starting
  `- Return:`. The plugin sends each bullet only for a line of that kind, so other lines don't borrow from it.

Lists can be written as `[a, b]`, or with one `- "item"` per line, which items containing commas need. `line_prefix`,
`tag_bank` and `exclaim_tags` can't use the `[a, b]` form, because brackets there mark voice tags.

The plugin requests the audio of `sample_line` and each permission line once, the first time it's needed, and keeps it
in `~/.claude/voice-buddy/cache/clips/<character>/`. Changing the line, voice, model, effects or `line_prefix` makes a
new clip.

Write the character as a person: history, temperament, how they treat you, how they came to talk as they do. Add about
eight things they said away from work, because the model copies the voice from them. Lines about work get repeated.

The plugin tells every character its role, so leave that out of the file: it keeps you company while Claude works,
doesn't do the work, and says the news and then what matters to it. The plugin also adds these rules: the line says
what the news is, including anything failed, unfinished or lost; it adds no facts about the work; and it leaves your
choices to you. Daydreams and free speech, set by `daydream_chance` and `freespeech_chance`, follow
looser rules.

### Life files

A character has a life of its own if a file named after it, such as `rocky.life.json` for `rocky.md`, sits beside it.
**Don't open Rocky's if you want his stories to surprise you.**

- `stories`: told in order, each as an `id`, finished `lines` spoken word for word, and a fact, `after`, that he may bring
  up once the story is over. Each line is spoken once.
- `story_lines_per_day`: the most story lines in a day, 6 by default, at least half an hour apart.
- `asides`: facts for the lines in between. The writer model turns one into a line, and none repeats until all are used.
- `gags`: running jokes, each with an `id`, `stages` told in order, and `gap_days` between them.
- `openings` and `returns`: facts for your first message after 4 hours, and after 2 days.
- `moves`: what the character does to you with a line, each with a `name`, what it `ask`s of the writer, and the `voices`
  that suit it.

When the stories run out, the character carries on with the rest. `~/.claude/voice-buddy/progress/<character>.json` holds
how far it has got; delete it to start again.

To score a character's lines, see [`evals/voice-buddy`](../../evals/voice-buddy/README.md).

## Cost and privacy

A line from a life file is at most one call to the writer model, and a story line is none. It sends the character's text
and a fact from the life file, and nothing of yours.

Any other line is two Haiku calls on your Claude Code sign-in, or one Haiku call and one OpenRouter call, with one more Haiku
call when Claude finishes a turn, plus about 300 characters at most of ElevenLabs credit and the `line_prefix`.

- Haiku sees your message and Claude's reply.
- An OpenRouter model sees Haiku's summaries, the character file's text and the character's `recent_lines`. Requests ask
  OpenRouter to use only hosts that don't collect data. The plugin keeps a plain-text copy of each request on your
  machine, in `~/.claude/voice-buddy/cache/openrouter-requests.log`.
- ElevenLabs sees the spoken line.
- In a chat, the model set by `writer_model` sees your messages as you typed them, without Haiku's summary in between.
  If that model fails or refuses, the window shows the error and no other model is tried. With an OpenRouter model, the
  request log above holds the chat as well.

Haiku is told to leave secrets and names out of the summary. That is an instruction, not a filter, and a name can slip
through.

## Troubleshooting

`~/.claude/voice-buddy/cache/voice-buddy.log` records each line, its character and timing, whether it was a story, a
line about the character's own life, a daydream or free speech, and any error.

`openrouter-requests.log` in the same folder records the full body of every request to OpenRouter, without the API key.
It starts again once it passes 1 MB.
