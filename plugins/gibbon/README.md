# gibbon

Claude Code plugin for project state tracking.

- `gibbon:project-scaffold` - set up a new project's state layout. `skills/project-scaffold/layout.md` defines the
  layout every gibbon skill shares.
- `gibbon:project-state-migrate` - audit an existing project's state tracking and optionally migrate it to the layout.
- `gibbon:checkpoint` - save what isn't recorded yet partway through a batch, so the user can `/clear` or `/compact` and
  carry on.
- `gibbon:wrap-up` - end a batch: record session state, commit, and have a fresh agent check the handoff.
- `gibbon:chart-workstream` - start a workstream whose route isn't clear yet: agree its goal, survey the area, create
  the tasks that can be stated now and list the rest as Not yet specified.
- `gibbon:interview` - interview the user one question at a time, writing each result into the doc it settles and sending
  questions of fact to background subagents.

Hooks, in every project with `docs/state/`:

- `SessionStart` runs `scripts/session_start.py` three times, once per `--part`, because Claude Code caps each hook's
  output at 10,000 characters: `routine` prints the session routine (with the `scripts/tasks.py` command), git status,
  and the project's `tools/project_checks.py` and deployed artefact hash results; `state` prints
  `scripts/check_state.py`'s validation and next tasks; `status` prints `docs/status.md`, cut to fit the cap with a
  note saying so. It prints the routine in full rather than a pointer to it, because Claude follows it more reliably
  that way; don't shorten it to save context. The `routine` part also copies `view/tasks.html` into the project's
  `docs/state/.view/` when it has changed: see Tasks view in `layout.md`.
- `PreToolUse` runs `hooks/pre_state_stamp.py` before an `Edit`, `MultiEdit`, `Write` or `Bash` call: it records the
  state files' and `docs/status.md`'s modification times, the text of `tasks.json` and `tests.json`, and the commit
  at `HEAD`.
- `PostToolUse` runs `hooks/post_state_check.py` after the same calls, when one changed those files since the stamp.
  It reports `check_state.py`'s errors, and its warnings on the entries the call changed, to Claude. For each change
  `hooks/state_rules.py` reserves for the user, it shows the user a one-line notice and tells Claude to keep the change
  if the user agreed to it or it follows from a decision they made, or else restore it from a saved copy and tell
  them. A change that makes an entry match the last commit again, such as restoring a value, isn't reported.

[Labels for results and decisions](../../docs/result-labels.md) explains why the session routine labels results instead of
calling them "accepted", and what to try if that falls short.

[Delegation review](../../docs/delegation-review.md) has the baseline and method for judging the session routine's
Delegating rule and `gibbon:checkpoint`. Read it when reviewing or changing either.

When adding a safeguard, prefer a hook that checks the result whatever tool produced it, exiting early when nothing it
checks changed, over a rule restricting which tools Claude uses. Tool rules narrow how Claude works and miss whatever
goes around them.
