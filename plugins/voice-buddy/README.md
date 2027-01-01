# voice-buddy

A desk buddy watches your Claude Code session and says a short line aloud, in the CLI and in VS Code:

| When | Line |
|---|---|
| You start a session, or come back to one after five minutes or more | A welcome that remarks on your message |
| Claude finishes a turn of a minute or more | How it went and whether you're needed, or nothing if the reply is trivial |
| Claude asks a question | That Claude needs an answer, and what about |
| Claude has waited about six seconds for permission | One of the character's `permission_lines`, picked at random |

Apart from permission lines, each line is written in two steps. Haiku gives the gist in a dozen words or so,
without steps or details, then the model set by `writer_model` performs it as the character.

The plugin stays silent for subagents, for headless `claude -p` runs, and when Claude stops with background tasks still
running. A new line cuts off the one playing, whichever session it came from.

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
  `/voice-buddy:character rocky, rocky, rocky-joke` has the plugin pick one of them at random for each line.

- `/voice-buddy:talk rocky` opens a terminal window where you chat with the character. With no name it picks one from
  your `character` setting.

## Talking to a character

Type in the chat window, and the character answers in text and aloud. Nothing you say there reaches your Claude Code
session, and the character can't see what Claude is working on.

- The character remembers the last ten exchanges, until you close the window or press Ctrl+C.
- While muted, replies are text only.
- Each reply starts the cooldown, so "finished" lines and welcomes hold off while you chat. Questions and permission
  prompts are still spoken, and cut off a reply that is playing.
- On macOS and Linux the command prints what to run in a terminal instead of opening a window.

## Settings

The plugin creates `~/.claude/voice-buddy/config.json` when it first runs, and adds new settings to it after an update:

- `character`: the name of a character, or the full path of a character file. Give a list, such as
  `["rocky", "rocky", "rocky-joke"]`, to have the plugin pick one at random for each line; a name listed twice comes up
  more often.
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
  slash, such as `openai/gpt-6-luna`, goes to OpenRouter. If that model fails or refuses, Haiku writes the line.
  Models that can't turn thinking off are slow, and may use up their tokens before writing anything.

Slash commands don't get a welcome. When you come back within the hour, the character hears how long
you were away about one time in four, and otherwise remarks on your message. After an hour or more it always hears.

Questions and permission prompts are always spoken, whatever these limits are.

## Characters

A character is a Markdown file. Put yours in `~/.claude/voice-buddy/characters/`, where plugin updates leave it alone.
A file there replaces a bundled character of the same name; copy [`rocky.md`](characters/rocky.md) as a starting point.

Three characters are bundled: `rocky`; [`rocky-joke`](characters/rocky-joke.md), who makes every line a joke; and
[`co-driver`](characters/co-driver.md), who panics as Claude ignores every pace note. To give a character several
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

Lists can be written as `[a, b]`, or with one `- "item"` per line, which items containing commas need. `line_prefix` and
`tag_bank` can't use the `[a, b]` form, because brackets there mark voice tags.

The plugin requests the audio of `sample_line` and each permission line once, the first time it's needed, and keeps it
in `~/.claude/voice-buddy/cache/clips/<character>/`. Changing the line, voice, model, effects or `line_prefix` makes a
new clip.

The character decides style, mood, order and emphasis, and how much of the line is about the work at all. The plugin's own
rules come first on a few points: facts about the work come only from the gist, a failure or missing test is mentioned,
decisions are left to you, the line stays under `max_characters`, and Claude is called by the name picked for the line.

## Cost and privacy

Each line is two Haiku calls on your Claude Code sign-in, or one Haiku call and one OpenRouter call, plus about 300
characters at most of ElevenLabs credit and the `line_prefix`.

- Haiku sees your message and Claude's reply.
- An OpenRouter model sees Haiku's summary and the character file's text. Requests ask OpenRouter to use only hosts
  that don't collect data.
- ElevenLabs sees the spoken line.
- In a chat, the model set by `writer_model` sees your messages as you typed them, without Haiku's summary in between. If
  that model fails, Haiku sees them too. The plugin doesn't save the chat, but it keeps the audio of the last ten lines.

Haiku is told to leave secrets and names out of the summary. That is an instruction, not a filter, and a name can slip
through.

## Troubleshooting

`~/.claude/voice-buddy/cache/voice-buddy.log` records each line, its character and timing, and any error.
