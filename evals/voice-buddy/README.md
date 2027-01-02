# voice-buddy line scoring

Scores how much a voice-buddy line sounds like Rocky from the novel Project Hail Mary, and whether it gets the news
right.

The goal is a sidekick who watches the work and reacts in their own way. Rocky comes first, and what works for him
should work for other characters, so anything that isn't about Rocky belongs in the plugin's rules and not in
`rocky.md`.

```
python -X utf8 evals/voice-buddy/score.py rocky          write and score 48 lines, about a minute
python -X utf8 evals/voice-buddy/score.py --calibrate    check the judge against book lines and fakes
```

`score.py` writes lines through the plugin's own `occasion_for` and `write_line`, with the model in your `config.json`,
and plays no sound. Opus judges them through `claude -p`, using your sign-in.

- **Score, 0 to 7:** `direct`, `feeling` and `simple` from [`rubric.md`](rubric.md), which every character shares;
  `grammar`, `literal` and `his` from [`evidence/rocky.md`](evidence/rocky.md); and `form`, which code checks.
- **Passes:** the share of lines that are `true`, `told` and `fair`.
- **Spread:** four runs of the same version scored from 5.46 to 5.90. Compare averages of four runs, and run both
  versions on the same day.

`calibration.json` holds book lines with their nouns moved to a desk, and invented fakes. Run `--calibrate` after any
change to `rubric.md`, `evidence/rocky.md` or the judge: book lines average 6.6, fakes 2.9, and a book line wins every
pairing. `evidence/rocky.md` comes from 56 lines that readers quoted online, which favour his short, excitable side.

To score another character, write `evidence/<character>.md`: who they are on the first line, then how they speak, then
one `name: question` line for each mark of their own.

`news.json` has been used for tuning. Before believing an improvement, score it on news nobody has tuned against.

The user has since called lines that score well here dull. [`rebuild/`](rebuild/README.md) holds the new direction, and this
scoring is due to be replaced with it.

## Results

Writer `deepseek/deepseek-v4.1-flash-1214`. Rows marked * were scored on other news, before this script existed.

| Version | Rocky | Passes |
|---|---|---|
| Rules and jokes in `rocky.md`, old plugin rules * | 1.9 | 54% |
| Best of five drafts written without the book as evidence * | 4.5 | 62% |
| Person, no sample lines * | 4.6 | 69% |
| Person with eight sample lines * | 5.7 | 79% |
| The same in the plugin (0.13.0) | 5.4, 5.7 | 69%, 69% |
| The same, rescored with the split rubric, four runs | 5.7 | 78% |
| Role moved from `rocky.md` to `LINE_RULES`, four runs | 5.6 | 78% |
| Requests given their own rules (0.14.1), one run | 5.8 | 73% |

Haiku as the writer, two runs on 0.13.0: score 5.3, passes 82%. It passed 89% of requests, against DeepSeek's 54%, but
its `grammar` was 67% against 93% ("Two test fail") and it took 2 to 4 seconds a line against under 1. The user chose to
stay on DeepSeek.

## What works

- Describe a person, then give about eight things he said away from work. The samples are worth about one point.
- Tell the writer to react to the news. The old instruction, which asked about failures, missing tests and whether the
  user is needed, made lines recite those even when the news had none.
- Give the role (watch the work, say the news, then what matters to you) to every character in `LINE_RULES`. A throwaway
  Jeeves, calm and wordy, rose from 5.3 to 5.8 and from 53% to 81% passes, over two runs each. Rocky didn't change by
  more than the noise.
- Give requests their own rules, `REQUEST_OCCASION`. Called "the news", a request came out as finished: "New version
  published." The line that fixed it says that what the user asks for is still to come, a wish or a plan. On 24 requests
  not used to choose it, passes rose from 54% to 76%, over three runs each.
- Rule an overused word out of most lines, picked at random, with `rare_words`. On requests not used to choose it, "good"
  fell from 60% of lines to 17%, and passes held (73% and 71%). The score fell from 5.6 to 5.4, mainly because the judge
  counts a bare "Good." as a feeling. On work news the score rose from 5.6 to 5.8. Four to six runs each.
- Ask Haiku for the main thing the reply says, and only that. The old `NEWS_RULES` told it to always mention missing
  tests and what the user is needed for, so it invented both. On 48 real turn endings not used to write the new rules,
  false summaries fell from 12 to 3, and those with the main point rose from 36 to 45.
- Tell the writer what the user last said, in `<request>` beside `<summary>`, when Claude finishes a turn. Over 48 real
  turn endings, two lines each, the share that told the news rose from 62% to 82%, and the share that linked it to what
  the user wanted from 48% to 76%. False claims were 15% before and 12% after. Opus preferred the new line 61 times and
  the old one 25. `score.py` has no requests in its news, so it doesn't test this.
- For daydreams (`DAYDREAM_OCCASION`), ask for one invented thing that has nothing to do with the work, and say that the
  user already knows the news. Told only that the line needn't be about the work, Rocky still reported it in most of 21
  lines. With the new wording, all 19 lines with no failure or choice in the news were about his own life, two of them
  after a word on the news, and the 6 others told the news first, as a rule then asked. The user had
  that rule removed, because a daydream isn't about the work. Rope turned up in about a third of lines. `score.py` never
  daydreams, so it doesn't test this.

## What doesn't

- **Sample lines or jokes about work:** the model repeats them. "Has no hands" reached a third of lines.
- **Showing the model its recent lines with a rule not to reuse them:** it copied them, and the user had it removed. The
  user brought the lines back as `recent_lines`, per character and with no rule. Over 120 lines each with five lines
  shown and with none, 17% and 16% shared three words in a row with one of the five lines before, and 3% and 0% repeated
  a whole sentence. `score.py` starts with no recent lines, so it doesn't test them.
- **Dropping the framing:** told only to be Rocky and react, the model reports the news with no reaction and scores 3.7.
- **Saying that Claude hasn't started yet:** Rocky recites it.
- **Telling him not to report a request back, or naming it `<request>` in the prompt:** no better, and worse combined.
- **Ruling out "want to see" as well:** he also stopped saying "You want", and passes on requests fell from 76% to 66%.
- **Rewriting his temperament so praise is rare, or asking for a reaction to the one thing:** "good" stayed in about half
  of the lines, and the second cut passes to 54%.
- **Swapping the sample "Want to see inside":** "want to see" or "show me" fell from 25% to 15%, with no better score.
- **A bank of 22 samples, whole or seven at random:** no better than eight.
- **Writing three lines and picking one in code, with moods and sampled lengths:** lowered all four drafts it was
  added to.
- **Ranking by a reviewer without a rubric:** two reviewers put first a draft that scores near the fakes.

## Next round

The scripts that checked Haiku's summaries against real session transcripts weren't kept.

1. **About a quarter of lines about requests fail**, mostly by claiming a cause or result: "You fixed what
   was ugly." Compare four runs of each version, then confirm on requests not used for tuning.
2. **`his` is 38 to 52%, `feeling` about 47%.** Many lines are correct and plain, above all questions to the user and
   dull news.
3. **"I want to see" or "show me" is in about 25% of lines about requests.** The judge marks one line at a time, so it
   can't see a habit. Count words across a run as well.
4. **Haiku's summaries** still say something false in about 1 of 16, and a few leave out a failure or unfinished work.
   `score.py` starts from clean summaries, so it doesn't see this. `REQUEST_RULES` is fine: none of 48
   real messages came out as already done, and 47 kept the main point.
5. `permission_lines` in `rocky.md` are still in the old style and drop "is" and "are".
