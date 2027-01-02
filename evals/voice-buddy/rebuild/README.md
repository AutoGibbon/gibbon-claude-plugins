# Rebuilding Rocky

Rocky gets projects of his own, told over days like a small serial, and talks about those instead of the user's work.
This folder holds the research, the material and the tests. [`docs/status.md`](../../../docs/status.md) has the plan.

## Findings

- **Why 0.20.2 is dull:** `NEWS_OCCASION` orders a report ("Say the news in a few words"), and the work summary is the
  only concrete thing in the prompt. On 2 January, 12 of 15 lines were about the work, including all 5 free speech
  lines. `rocky.md` says he has a project but never names it.
- **Recent lines get copied:** a daydream came back almost word for word 2.5 minutes later, with the first in the prompt.
- **Delivery is muted:** `stability: 1.0`, `[dry]` before every line, and `tags_per_line: 0`. `exclaim_tags` needs "!",
  which none of those 15 lines had.
- **Who he is:** a centuries-old master engineer with a five-year-old's volume, deadly serious, who always wants
  something from his friend. If a notification could say a line, cut it.
- **DeepSeek needs the content dealt to it:** an event, what he is doing to his friend (the move), a feeling and a length.

## Tests on DeepSeek

- **Drafts A and B**, written separately: livelier, with about one line in four (A) and one in five or six (B) muddled or
  flat, by their writers' count. Both tell him not to announce the event. Run on the real projects, they were funny in
  places but the story could not be followed, so both were dropped.
- **Merged version, `merge/system-c2.txt`:** also gets the project and what the friend already knows, and tells what
  happened. The story can be followed. It still invents plots that don't follow and sometimes recites.
- **Written ahead or live:** the user picked lines written ahead by Claude 7 times and DeepSeek's once, with 3 both and 1
  unsure. See [`bolt-lines.md`](bolt-lines.md).

No line here has been heard aloud.

## Files

- `research-film.md`, `research-speech.md`, `research-tags.md`: who he is, how he talks, and ElevenLabs v3 tags.
- `../results/research-craft.md`: keeping a character alive over months, ranked mechanisms, and how to judge interest.
  Git ignores it and it must stay out of the repo, because it quotes lines about the user's private work.
- `projects.md`: 8 projects of 12 events, ranked, with what was cut. In The Tick, keep "it is his own leg" out of any
  prompt until event 9.
- `scenarios.md`: 30 one-offs, 6 running gags, 15 permission lines, and openings. Most of its sample lines flip from one
  feeling to its opposite, which would become a formula: mix in single-mood deadpan ones.
- `persona-a/`, `persona-b/`: the final drafts, with their test runs.
- `merge/`: the merged prompt, its test script and two unpicked runs. This repeats the first run's setup for version C:
  `python -X utf8 evals/voice-buddy/rebuild/merge/run.py <full path to merge> system-c2.txt <output>.json C`
