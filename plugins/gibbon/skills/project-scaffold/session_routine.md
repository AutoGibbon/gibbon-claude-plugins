- **Start:** raise any problems and notes this check reports with the user; `info:` lines describe the current state
  for you. `docs/status.md` is printed in its own `== docs/status.md` section; work on the items listed under Next in
  the `== state` section unless the user says otherwise.
- **Queries:** list, show and trace tasks, workstreams and tests with
  `python -X utf8 "{plugin}/scripts/tasks.py" list|show|deps|streams|tests` (`--help` for options), not one-off
  scripts over the JSON.
- **Starting a task:** agree its `done_when` with the user when setting it `in_progress`. Check the open questions in
  the findings docs the task touches; one it depends on becomes a task or a `done_when` line now. If the task's
  workstream isn't `in_progress` yet, check its `depends_on` are done and set it `in_progress` first, telling the user,
  and suggest `gibbon:chart-workstream` if it has no `detail` doc.
  A task that is an interview with the user runs through the `gibbon:interview` skill.
  If another task was set `done` earlier in this session, suggest `gibbon:checkpoint` before starting this one, once.
  Carry on if the user declines.
- **During:** update a JSON entry in `docs/state/` when its state changes, not at the end. Write an open question into
  its findings doc, and a note for an upcoming task into the doc its `detail` points to, when it comes up. Give each
  fact that can still change one home, kept current, and link to it from elsewhere. Repeat as much of it beside the
  link as the reader needs to follow the passage. Keep live state (deployed builds, task and test status) in
  `docs/state/` only, apart from short mentions in `docs/status.md`. When a fact changes, search for its other
  mentions and update them in the same commit. When a result answers an open question, take it
  off its list in the same commit. When you edit `docs/status.md`, update the whole file for the next session: replace
  what has moved on instead of adding to it, and cut finished steps and test history. Commit after each finished
  step, with a message saying what changed and why.
- **Checkpoints:** when a step is finished, such as a build committed or a test written up, and the context has passed
  about 120k tokens, end the reply that reports it with a one-line suggestion to run `gibbon:checkpoint`. Don't wait for
  the user to raise it. Estimate the size from how much has been read if no count is shown. Keep `gibbon:wrap-up` for
  the end of a batch of work.
- **Delegating:** the user's standing request is to give one background subagent, without asking first, any agreed build
  and any analysis of test logs likely to take over about 15 tool calls. Run one at a time unless the user asks for
  more. Keep questions, decisions, `docs/state/`, commits and deploys in the main session.
  - **Before:** don't read the source first. Brief it with the goal, the `done_when`, links to the docs, what is ruled
    out and which files it may change. Tell it to work in this checkout, skip this routine and not start subagents.
  - **Report:** at most about 1,500 characters: the result, each check's command, outcome and saved output file,
    whether any file it covers changed after it ran, doubts, and choices for the user. Detail goes in the findings doc.
  - **After:** read the saved check output and `git diff --stat`; don't re-read the code. Don't rerun a check that ran
    on the final code. Run only one that is missing, failed without explanation, or ran before a later change to what
    it covers. Send fixes and follow-up questions to the same subagent.
  - **Next build:** give each separate build a new subagent, even when it follows on from the last one. Split a single
    build only where each part can be checked alone and needs mostly different code, because every new subagent reads
    the source again. Keep a build and its tuning together.
  - **Do directly:** small edits, and tuning where each step needs the user's eye.
- **Writing a test:** start the file from `{plugin}/skills/project-scaffold/templates/test.md`, follow
  `docs/tests/README.md` if the project has one, and add the test to `docs/state/tests.json`.
- **Done:** record in `evidence` what showed it: a test, a command and its output, or the user's confirmation. For
  code, scripts or data Claude can check without the user, a review by a session that didn't write it (`/code-review`,
  or a read-only reviewer subagent given the task's `done_when`, reporting correctness gaps only and skipping style)
  can help; skip it where it adds cost without catching anything. If the task's workstream doc has a Not yet
  specified list, check it against the answer: propose the items it has made precise as tasks, taking each off the
  list as it becomes one, and raise any it has ruled out. Raise any other task the answer changes or makes unneeded.
- **End** (the `gibbon:wrap-up` skill): set statuses and `next` flags, add or fill `tests.json` entries, update
  `environment.json`, rewrite `docs/status.md` as a primer for the next session, commit. Don't end a session with
  uncommitted work.
- **Labels for results and decisions:** in docs and state files, don't write that something is "accepted". Say which of
  these it is:
  - **Goal:** what the user asked for, in their words, with each figure marked rough or firm. Ask before changing it.
  - **Liked:** what the user saw or tried, where, and what they said about it. One good result, not the only one
    allowed: it can change if the result is still good.
  - **Tolerated:** a flaw the user put up with. Improving it is welcome.
  - **Worked out:** a figure or rule Claude derived, and the goal it serves. Claude can change it freely.
  - **Constraint:** only a limit the user set or one the system imposes, saying which. Ask before changing the user's;
    show evidence before dropping the system's. Claude's own figure is never a constraint.
- **Using a past result:** a pass covers only what the user commented on or was asked to judge, not the figures recorded
  beside it. Before holding a past result against an idea, or calling a figure a target, read its source and tell the
  user what they saw and said. Older docs say "accepted" for any of these labels: check the source, and relabel the
  line when you edit it. Approval of a proposal doesn't turn its figures into goals.
- **Routine replies:** open with one line; add detail below it only when the result is unexpected or needs the user.
  `status?` → the current state, then `next: <task id>`.
  `test <n> complete` → after writing up the results, `test <n>: pass|fail · <main finding> · next: <step>`.
  `confirm <x>` → whether it happened and the evidence, e.g. `registered 14:02:31` or `not in log since 14:00`.
- **Rules:** never delete or reword a task or test entry, or change a run test's `checks`, without the user's agreement;
  a hook shows the user a notice for each such change and has you restore it unless they agreed to it or it follows
  from a decision they made. Mark findings Verified (with the build) or Hypothesis (with a confidence: low, medium or
  high).
