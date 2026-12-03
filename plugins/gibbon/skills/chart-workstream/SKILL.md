---
name: chart-workstream
description: Chart a workstream whose route isn't clear yet, in a project with docs/state/ - agree its goal with the user, survey the area in an interview, create the tasks that can be stated now, and write the rest into the workstream's own doc as Not yet specified and Out of scope. Use when the user says "chart a workstream", "start a workstream", "new workstream" or "chart <workstream>", or a workstream is starting with no detail doc. Not for adding one task to a workstream whose route is already clear.
---

# Chart a workstream

Turn a loosely defined piece of work into a workstream whose next steps are clear: a goal, the tasks that can be
stated now, and a written list of what can't be yet. Charting settles none of those tasks itself; they are worked
one per session afterwards. Read "Workstreams", "Open questions" and "Interviews" in
`${CLAUDE_PLUGIN_ROOT}/skills/project-scaffold/layout.md` first.

## 1. Find the workstream

- An existing workstream: read its item and tasks with
  `python -X utf8 "${CLAUDE_PLUGIN_ROOT}/scripts/tasks.py" show <id>` and `deps <id>`, its detail doc, and the
  findings and interview files they link to. Also read the docs it answers to and feeds: any its detail doc or
  `CLAUDE.md` says to design or review against, such as a spec or design, at least their sections on the
  workstream's topics. Read them before the first question; the interview builds on what they already settle. If it
  already has a doc with a Not yet specified list, this chart refines it: propose changes to what's there rather than
  starting over.
- A new workstream: agree its id and title with the user, and what it depends on.

## 2. Agree the goal

Run the interview through the `gibbon:interview` skill, recorded in `interviews/<workstream-id>.md` beside the
workstream's doc. Open with what the docs already settle in the area, in a few lines, so the user can correct a
misreading before the survey builds on it. Then start with the goal: agree the workstream's `done_when` before anything else, because it fixes what
is in scope.

## 3. Survey the area

Carry on the interview broad rather than deep: cover the whole area the goal spans before following any one thread,
to find the decisions to come, the facts they wait on, and the first steps that can be taken now. Don't settle the
decisions themselves; each becomes a task or stays in Not yet specified. Facts go to background subagents as the
interview skill says.

Follow an answer only far enough to state the decision it raises. Record that decision as a task's To settle item or
a Not yet specified entry, and move to the next area.

Sort what the survey finds by the test in "Open questions": a decision that can be stated precisely now is a task,
even if it is blocked; one that can't stays in Not yet specified. Work past the goal goes in Out of scope.

If the survey finds nothing unclear, the workstream needs no chart: say so, propose its tasks directly, and skip the
Not yet specified list.

## 4. Write it down

- The workstream's doc: `docs/<workstream-id>/README.md`, from
  `${CLAUDE_PLUGIN_ROOT}/skills/project-scaffold/templates/workstream.md`, so its `interviews/` folder sits beside it.
- A topic doc per task that needs one, beside the README, with a "To settle" list of the notes the task starts from.
- In `tasks.json`, after the user agrees the list: the workstream item with `detail` pointing at the README, and the
  tasks, each with its `done_when`, `depends_on` and `detail` pointing at its topic doc or the README section it
  fills, never at a "To settle" list, which goes once the task is done. Flag the
  first one `next`.
- Move notes about the workstream's topics from other docs into its docs, and leave a link where they were.

## 5. Check and stop

Run `python -X utf8 "${CLAUDE_PLUGIN_ROOT}/scripts/session_start.py"` from the project directory and fix its errors.
Then stop: charting is one session's work. Reply with the goal, the tasks created, the Not yet specified list in a
line each, and suggest `gibbon:wrap-up`.
