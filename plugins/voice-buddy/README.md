# voice-buddy

A desk buddy watches your Claude Code session and says a short line aloud, in the CLI and in VS Code:

| When | Line |
|---|---|
| You start a session, or come back to one after five minutes or more | Haiku writes a welcome from your message |
| Claude finishes a turn of a minute or more | Haiku writes one from your message and Claude's reply, or stays silent if the reply is trivial |
| Claude asks a question | Haiku writes one from the question |
| Claude has waited about six seconds for permission | One of the character's `permission_lines`, picked at random |

The plugin stays silent for subagents, for headless `claude -p` runs, and when Claude stops with background tasks still
running. A new line cuts off the one playing, whichever session it came from.

## Requirements

- Python 3.10 or later, and `ffplay` (part of FFmpeg), both on `PATH`.
- `ELEVENLABS_API_KEY` in your environment. The key needs only Text to Speech access.

## Commands

- `/voice-buddy:mute` toggles mute for every session; `/voice-buddy:mute on` and `off` set it.
- `/voice-buddy:volume 50` sets the volume, 0 to 100, and plays a sample. With no number it shows the volume.
- `/voice-buddy:character rocky` switches character. With no name it lists the characters available.

## Settings

The plugin creates `~/.claude/voice-buddy/config.json` when it first runs, and adds new settings to it after an update:

- `character`: the name of a character, or the full path of a character file.
- `muted`: `true` or `false`.
- `volume`: 0 to 100.
- `min_turn_seconds`: no "finished" line for a turn shorter than this, 60 by default.
- `cooldown_seconds`: the least time between "finished" lines and welcomes across all sessions, 180 by default.
- `greeting`: `true` to have the character greet you when you send the first message of a session.
- `return_after_seconds`: the character welcomes you back when you send a message after Claude has been idle for this
  long, 300 by default. `0` turns it off.

Slash commands don't get a welcome. Haiku is told the time of day and roughly how long you were away.

Questions and permission prompts are always spoken, whatever these limits are.

## Characters

A character is a Markdown file. Put yours in `~/.claude/voice-buddy/characters/`, where plugin updates leave it alone.
A file there replaces a bundled character of the same name; copy [`rocky.md`](characters/rocky.md) as a starting point.

- `voice_id` (required): the ElevenLabs voice ID.
- `name`: shown when you switch to the character.
- `model`: the ElevenLabs model ID, `eleven_v4_turbo` by default. Style tags such as `[excited]` need a v3 or v4 model.
- `stability`, `similarity_boost`: ElevenLabs voice settings, each 0 to 1.
- `line_prefix`: voice tags put before every line, such as `[robotic tone] [short pause]`. Give a list to have the
  plugin pick one at random for each line. `sample_line` and each permission line always get the same one.
- `tag_bank`: voice tags such as `[sighs], [breathy], [teasing]`. For each line the plugin draws four at random, Haiku
  places the ones that suit the news, and the plugin removes any others.
- `filter_preset_id`, `distance`, `environment_id`, `send_level`, `background_noise_id`: ElevenLabs audio effects, such
  as `filter_preset_id: low_quality_phone`. ElevenLabs lists the IDs at `GET /v1/audio-effects/catalog`. Set effects
  here even if you picked them on its website, because the plugin sends them with each line.
- `calls_claude`: what the character calls Claude. Give a list, such as `[Robot, Robot, Helper]`, to have the plugin
  pick one at random for each line; a name listed twice comes up more often.
- `calls_user`: a name or list of names for you. The plugin has Haiku use one in about two lines out of five.
- `sample_line`: played when you set the volume.
- `permission_lines`: a list of lines.
- The text below the frontmatter describes the personality and speech style. Write `{claude}` where it names Claude, or
  `{Claude}` at the start of a sentence, and the plugin fills in the name picked for the line.
  Describe here, too, how the character greets you and welcomes you back.

Lists can be written as `[a, b]`, or with one `- "item"` per line, which items containing commas need. `line_prefix` and
`tag_bank` can't use the `[a, b]` form, because brackets there mark voice tags.

The plugin requests the audio of `sample_line` and each permission line once, the first time it's needed, and keeps it
in `~/.claude/voice-buddy/cache/clips/<character>/`. Changing the line, voice, model, effects or `line_prefix` makes a
new clip.

The plugin itself sets the length limit, puts what you need to do first, and tells Haiku to report failures accurately
and leave out code, secrets and names. These rules override the character.

## Cost and privacy

Each line is one Haiku call on your Claude Code sign-in, plus about 300 characters at most of ElevenLabs credit and the
`line_prefix`. ElevenLabs receives only the spoken line. The rule against secrets and names is an instruction
to Haiku, not a filter.

## Troubleshooting

`~/.claude/voice-buddy/cache/voice-buddy.log` records each line, its timing, and any error.
