# voice-buddy line scoring

Scores how much a voice-buddy line sounds like Rocky from the novel Project Hail Mary, and whether it gets the news
right.

```
python -X utf8 evals/voice-buddy/score.py rocky          write and score 48 lines, about a minute
python -X utf8 evals/voice-buddy/score.py --calibrate    check the judge against book lines and fakes
```

`score.py` writes lines through the plugin's own `occasion_for` and `write_line`, with the model in your `config.json`,
and plays no sound. Opus judges them through `claude -p`, using your sign-in.

- **Rocky score, 0 to 7:** `grammar`, `literal`, `direct`, `feeling`, `his` and `simple` from [`rubric.md`](rubric.md),
  plus `form`, which code checks.
- **Passes:** the share of lines that are `true`, `told` and `fair`.
- **Spread:** two runs of the same version scored 5.44 and 5.65, so treat a difference under about 0.3 as noise.

`calibration.json` holds book lines with their nouns moved to a desk, and invented fakes. Run `--calibrate` after any
change to `rubric.md` or the judge: book lines average 6.6, fakes 2.9, and a book line wins every pairing. The rubric is
written for Rocky only. It comes from 56 lines that readers quoted online, which favour his short, excitable side.

`news.json` has been used for tuning. Before believing an improvement, score it on news nobody has tuned against.

## Results

Writer `deepseek/deepseek-v4.1-flash-1214`. Rows marked * were scored on other news, before this script existed.

| Version | Rocky | Passes |
|---|---|---|
| Rules and jokes in `rocky.md`, old plugin rules * | 1.9 | 54% |
| Best of five drafts written without the book as evidence * | 4.5 | 62% |
| Person, no sample lines * | 4.6 | 69% |
| Person with eight sample lines * | 5.7 | 79% |
| The same in the plugin (0.13.0) | 5.4, 5.7 | 69%, 69% |

## What works

- Describe a person, then give about eight things he said away from work. The samples are worth about one point.
- Tell the writer to react to the news. The old instruction, which asked about failures, missing tests and whether the
  user is needed, made lines recite those even when the news had none.
- Ask Haiku for the main thing the reply says, and only that. The old `NEWS_RULES` told it to always mention missing
  tests and what the user is needed for, so it invented both. On 48 real turn endings not used to write the new rules,
  false summaries fell from 12 to 3, and those with the main point rose from 36 to 45.

## What doesn't

- **Sample lines or jokes about work:** the model repeats them. "Has no hands" reached a third of lines.
- **Showing the model its recent lines:** it copies them. The user had this removed.
- **Saying that Claude hasn't started yet:** Rocky recites it.
- **A bank of 22 samples, whole or seven at random:** no better than eight.
- **Writing three lines and picking one in code, with moods and sampled lengths:** lowered all four drafts it was added to.
- **Ranking by a reviewer without a rubric:** two reviewers put first a draft that scores near the fakes.

## Next round

1. **Requests (`greeting` and `return`) fail `true` and `told` most.** Rocky treats a request as finished work: "Cheaper
   hosting tried." Find wording that marks it as a request without giving him a phrase to recite.
2. **`his` is 33 to 38%, `feeling` about 47%.** Many lines are correct and plain, above all questions to the user and
   dull news.
3. **Habits forming:** "Good.", "I want to see", "Now you rest".
4. **Haiku's summaries** still say something false in about 1 of 16, and a few leave out a failure or unfinished work.
   `score.py` starts from clean summaries, so it doesn't see this. `REQUEST_RULES` hasn't been measured.
5. `permission_lines` in `rocky.md` are still in the old style and drop "is" and "are".
