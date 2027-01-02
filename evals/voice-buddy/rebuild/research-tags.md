# Voice tags for Rocky (ElevenLabs)

Read 2027-01-02. Labels: **[DOC]** ElevenLabs text, **[OLD DOC]** ElevenLabs text since removed, **[EAR]** the user's
notes in `delivery-lines.txt`, **[USER]** third-party report, **[INFER]** my inference, **[RAN]** I ran the repo's code
locally, with no API call. Nothing was listened to.

## 1. What is holding him back, most likely first

1. `tags_per_line: 0`: the writer is told to use none, and `tidy` strips any it writes.
2. `stability: 1.0`. [OLD DOC] v3 guide, Oct 2025 to at least 29 Jul 2026: "Robust: Highly stable, but less responsive to
   directional prompts". "For maximum expressiveness with audio tags, use Creative or Natural settings. Robust reduces
   responsiveness to directional prompts." [DOC] Current API reference: "Higher values can result in a monotonous voice
   with limited emotion." Default 0.5.
3. `[dry]` opens every line. [DOC] A tag's emotion carries forward until the next tag, and "Contrasting tags on the same
   words can blur the performance". [INFER] `[dry]` is the direct opposite of what he should be.
4. `exclaim_tags` almost never fire. [RAN] The current log holds 15 Rocky lines (2 January): none has "!", none
   has a tag. The chance is 0.6 x 0.5 = 30% even on lines that do have "!".
5. `distance: 0.6`. [DOC] "Higher values roll off low and high frequencies". With `low_quality_phone` on top, [INFER]
   breath, whisper and soft detail go first. Loud, pitched feelings survive.
6. The model. [DOC] v4 "follows audio tags more reliably than earlier models, including when the voice wasn't trained on
   that delivery". The user moved from v4 Turbo to v3 with a new voice in 63a5f45, so this is a choice to re-test only.

## 2. Tags by evidence

The v4 guide says its techniques, tags included, also apply to v3; the help page says "The same tags work with both
models". There is no fixed list. "Listed" means ElevenLabs uses the tag in a guide or blog, not that it works in this voice.

| Evidence | Tags |
|---|---|
| [EAR] in the worked versions, no complaint noted | `[shout]`, `[happy]`, `[bossy]`, `[fast]` ("odd pace that still works"), prefix `[dry][robot][uneven tones]` |
| [EAR] failed | `[rise]` before a word; capitals worked better |
| [DOC] guide, emotion and delivery | `[excited] [curious] [mischievously] [sarcastic] [crying] [whispers] [happy] [sad] [angry] [annoyed] [appalled] [thoughtful] [surprised]` |
| [DOC] guide, sounds | `[laughs] [laughs harder] [starts laughing] [chuckles] [giggles] [wheezing] [snorts] [sighs] [frustrated sigh] [exhales] [exhales sharply] [inhales deeply] [happy gasp] [clears throat] [gulps] [swallows]` |
| [DOC] help page | `[shouts]` |
| [DOC] v3-era blogs | `[gasps] [sigh of relief] [awe] [panicking] [nervous] [frustrated] [cheerfully] [playfully] [stammers] [hesitates] [rushed] [matter-of-fact] [childlike tone] [sci-fi AI voice] [deadpan]` |
| [DOC] v4 list only ("Every tag in this list works on Eleven v4") | `[proud] [amazed] [disgusted] [smug] [triumphant] [playful] [repelled] [softly] [drawn out] [snappy] [booming] [startled]`; `[softly]` is also in the joint v3/v4 guide |
| [DOC] pace | `[pause] [short pause] [long pause] [slowly] [rushed]`; no SSML breaks on v3 or v4 |
| [DOC] experimental, "may be less consistent across different voices" | `[sings] [woo] [strong X accent]` |
| [DOC] sound effects | `[applause] [explosion] [clapping]`; the v4 guide warns a tag can be taken as a sound when delivery was meant |
| No source found | `[hums] [humming] [trills] [chirps] [chord] [musical tones] [robot] [uneven tones]` (the last two work by [EAR]) |

User reports, thin:
- [USER] An AAC app (spokenaac.com) using v3: "Sometimes the voice will read your tags out loud... Other times, a tag might
  be ignored completely."
- [USER] smolevich.com: v3 spoke no tag words in one test; v2 did. Bracketed text is billed (64 characters against 44).
- [USER] micdrop.dev, on v4 Turbo: give the writer a list, one to three tags per answer, placed right before the words.
  Without a limit "the voice overacts". Voice descriptions play more reliably than sound effects. Tags lengthen audio.
- I found no Reddit thread I could read, and no tag-by-tag v3 test. One roundup's "0.3 to 0.5 stability" is unsourced.

## 3. Settings

- **Stability.** Try 0.5 ("Natural"), then 0.0 ("Creative") only if 0.5 is still flat. [OLD DOC] Creative is "prone to
  hallucinations": extra or wrong words. [INFER] The cost of 0.5 is more take-to-take change, and the robot timbre may drift
  between lines, which `[robot]` may or may not hold.
- **Short lines.** [OLD DOC, alpha era] "Very short prompts are more likely to cause inconsistent outputs", with over 250
  characters advised. Rocky's are about 50 to 90, so the swings will be larger than in the demos.
- **Accepted values.** The API reference gives no step for v3. The app had three named positions. I recall the API
  rejecting other values on v3, but could not confirm it, so use 0.0, 0.5 or 1.0.
- **Voice.** [OLD DOC] The voice is "the most important parameter"; "Don't expect a whispering voice to suddenly shout with
  a [shout] tag." I can't see what his voice was trained on. [DOC] Professional clones are "not fully optimized" for v3.
- **`style`, `speed`.** In the API. The guides give neither a role in tag response, v4 has neither, and our code sends
  neither. Leave them.
- **Filter.** Lower `distance` to about 0.3 if soft tags vanish. Keep the phone filter.
- **Cost.** Changing stability or the prefix remakes all 11 fixed clips once, each when next played.

## 4. Writing with tags

- **Placement.** [DOC] Immediately before the words, or after for a sound: `This is hard. [sighs]`. One tag per clause; a new
  one only where the feeling changes.
- **Number.** [INFER, from the one-per-clause rule and micdrop] 8 to 16 words: one or two. 17 to 30: up to three. One feeling
  tag plus one sound is a good shape. Two feelings in one short line suits Rocky, whose moods flip, if each has its own
  sentence.
- **Capitals.** [DOC] add emphasis. [EAR] better than `[rise]`; part-word capitals steer odd stress. [INFER] They fight
  `[softly]` and `[worried]`: "[softly] You sleep NOW" is likely to bark.
- **Ellipses.** [DOC] add pauses and weight. [INFER] They suit worry and disgust, and drain excitement.
- **Exclamation marks.** [INFER] A flat full stop argues with `[excited]` or `[shout]`. The writer needs to use "!".
- **The words must carry the feeling.** [DOC] The model reads context. "[disgusted] Update finished." will be weak.
- **Case, commas.** [DOC] `[whispering, playful]` in one bracket is one mixed direction.

## 5. Recommended bank

Core, 15 tags:

| Mood | Tag | Evidence | Risk |
|---|---|---|---|
| Delight | `[excited]` | DOC guide | Low. Human presenter gush may cover the robot |
| | `[happy]` | EAR, DOC | Low |
| | `[amazed]` | DOC v4 list | Medium on v3. Fallback `[surprised]` |
| | `[laughs]` | DOC guide | Medium: a human laugh from an alien |
| Pride, bossiness | `[proud]` | DOC v4 list | Medium on v3: may be too subtle |
| | `[bossy]` | EAR | Low |
| Outrage | `[shout]` | EAR | Low. Startling if frequent |
| | `[appalled]` | DOC guide | Low to medium |
| | `[annoyed]` | DOC guide | Low. May sound sulky rather than outraged |
| Disgust | `[disgusted]` | DOC v4 list | Medium on v3: may add an "ugh" |
| Worry, tenderness | `[worried]` | DOC v3/v4 guide | Low |
| | `[softly]` | DOC v3/v4 guide | Medium: filter and distance may bury it |
| Curiosity | `[curious]` | DOC guide | Low |
| Reactions | `[gasps]` | DOC v3 blog | Medium: short, may be lost in the filter |
| | `[sighs]` | DOC guide | Low. Overused, it turns him world-weary |

Audition before adding: `[childlike tone]` (documented for v3, but may change the voice's age and lose the robot),
`[snorts]`, `[frustrated sigh]`, `[happy gasp]`, `[smug]`, `[triumphant]`, `[rushed]`, `[woo]`, `[sings]`, `[hums]`.

Leave out: `[whispers]` (needs a voice and filter that carry it), `[sarcastic]`, `[deadpan]`, `[dry]` (wrong character),
`[crying]` (too much), accents, scene sounds.

**Music.** Treat model-made chords as unlikely to be dependable: `[sings]` sings the words, and no source supports `[hums]`.
[INFER] A steadier route is a handful of short chord clips by mood, made once (ElevenLabs Sound Effects, whose v3 is
documented as having "better vocal and musical sounds", or any synth), played by `ffplay` before some lines. That is a
separate feature.

Examples, in the form sent after the prefix:
- `[proud]Rope holds! I make very good rope. [bossy]You say thank.`
- `[gasps] New tool! [excited]Give give give! I want to see inside.`
- `[disgusted]Water on floor... [shout]Close VALVE!`
- `[worried]You sit eleven hours. [softly]Sleep. I watch.`

## 6. How the code handles it today

Paths are under `F:\GIT\claude-project-skills\plugins\voice-buddy`. V = `scripts\voice_buddy.py`.

Works already: `tag_bank` and `tags_per_line` exist; `tidy` allows only banked tags; `stress_words` skips tags; `end_questions`
copes with tags; chat shows text without tags (V:1114) and speaks with them; `score.py:145` strips tags before scoring; the
prefix doesn't count toward the limit.

Clashes:

| Where | Problem | Change |
|---|---|---|
| `characters\rocky.md:21` | 0 = none | `tags_per_line: 1-2`, and add `tag_bank` |
| `characters\rocky.md:5` | 1.0 | 0.5, by ear |
| `characters\rocky.md:10` | `[dry]` | `"[robot][uneven tones]"`, by ear |
| V:732-735 `inflect` | [RAN] stacks a clashing tag on the writer's own: `[disgusted] [happy]WATER on FLOOR!` | Add the tag only when the line has none: `if tags and exclaimed and not tags_in(line) and ...`. Keep `exclaim_tags` as the fallback |
| V:198-200, V:646-647 | Suggests tags at random, exactly as many as the limit, so a happy line is pushed toward `[disgusted]` | Drop "lean towards"; tell it to match the feeling. Shuffle the bank's order if variety is wanted. Remove V:94-96 |
| V:146, V:156 | "Output only the words you speak" argues against tags | "Output only the words you speak and any voice tags" |
| V:654 | "Use at most 16 words" may count tags; the character-limit branch says "tags included" | Append ", not counting voice tags" when the character has a bank |
| V:727 | A tag before "No" or "but" blocks the added pause. [RAN] `[sad, but calm]` becomes `[sad... but calm]` | Regex below. Optional with single-word tags |
| V:576-577 `tidy` | Near misses (`[shouts]`, `[proud, loud]`) vanish with no trace | Log dropped tags. Optional |
| V:561-568, 578-580 | The minimum is only a request; over the maximum, later tags go first, so a closing `[sighs]` is lost | Accept |
| V:725 | Random capitals also land on tender lines | Optional: skip `stress_words` if the line has `[softly]` or `[worried]`. Settle by ear |
| V:1008 | Recent lines keep their tags. Today's five have none, which may discourage tags until they roll over; later he may copy them | No change; watch. Clear `cache\recent\rocky.json` at the switch |
| `characters\rocky.md:23-33` | Permission lines skip `perform` and `inflect`, so they stay flat | Write tags into them by hand |
| `README.md:87-88, 99-100` | Describe the suggestion and the exclaim tag | Update. Also bump `.claude-plugin\plugin.json:3` |

Proposed rule:

    - Voice tags are bracketed words that steer the voice. Use only these: {bank}. Pick the one that matches what you feel,
      and put it right before the words it colours. Use a new one only where the feeling changes. Never name the tag aloud.

Tested regex for V:727:

    r"[.,]\s+(?=(?:\[[^\[\]]*\]\s*)*(?:No[.,!]|but\b))(?![^\[\]]*\])"

Frontmatter to try:

    stability: 0.5
    line_prefix: "[robot][uneven tones]"
    tags_per_line: 1-2
    tag_bank: "[excited], [happy], [amazed], [laughs], [proud], [bossy], [shout], [appalled], [annoyed], [disgusted], [worried], [softly], [curious], [gasps], [sighs]"

Free-form tags such as `[proud, showing off]` are documented, mainly for v4. They pass only if banked exactly. Keep the fixed
list: each tag can then be judged by ear.

## 7. Only the user's ear can settle

1. Stability 1.0 against 0.5 against 0.0, same lines. Does the robot survive?
2. Prefix with and without `[dry]`.
3. Each core tag in this voice, v4-list ones first: `[proud] [amazed] [disgusted]`.
4. Whether `[laughs]` and `[gasps]` sound like Rocky or like a person.
5. Whether `[softly]` survives the filter at distance 0.6.
6. `eleven_v4` or `eleven_v4_turbo` with the present voice.

Order: use the four examples in section 5. Settle 1, then 2, changing one thing at a time, then try single tags. Make two or
three takes of each, because one take proves little on short text. Four lines x three takes x three stability values is
about 36 clips, roughly 3,300 characters with the prefix.

## Sources

- https://elevenlabs.io/docs/overview/capabilities/text-to-speech/best-practices (current)
- https://web.archive.org/web/20260729093134/https://elevenlabs.io/docs/overview/capabilities/text-to-speech/best-practices (v3 stability and voice text)
- https://web.archive.org/web/20251017011110/https://elevenlabs.io/docs/best-practices/prompting/eleven-v3 (alpha, short prompts)
- https://elevenlabs.io/docs/overview/capabilities/text-to-speech/eleven-v4
- https://elevenlabs.io/docs/overview/models
- https://elevenlabs.io/docs/api-reference/text-to-speech/convert
- https://elevenlabs.io/docs/help-center/product/core-capabilities/text-to-speech/how-do-audio-tags-work-with-eleven-v3-and-v4
- https://elevenlabs.io/blog/elevenlabs-audio-tags-list (v4 list), https://elevenlabs.io/blog/v3-audiotags
- https://elevenlabs.io/blog/eleven-v3-character-direction, https://elevenlabs.io/blog/eleven-v3-audio-tags-expressing-emotional-context-in-speech
- https://spokenaac.com/blog/elevenlabs-audio-tags-in-aac/, https://voice.smolevich.com/blog/elevenlabs-v3-audio-tags, https://micdrop.dev/blog/elevenlabs-audio-tags-voice-agent
