---
name: checkpoint
description: Save what this conversation holds that the project's docs don't, partway through a batch of work, so the user can clear or compact the context and carry straight on. Use when the user says "checkpoint", "running wrap up", "save and clear", "save and carry on", "clear and continue", or agrees to a checkpoint Claude suggested. Not for ending a batch of work or handing over (use gibbon:wrap-up, which also reviews the docs).
---

# Checkpoint

Save the work in progress so it carries on after `/clear` or `/compact`. Keep it short: record only what is missing,
commit, and tell the user which command to type. Don't list the items for review first, rewrite docs that are already
right, or spawn a cold read; `gibbon:wrap-up` does those at the end of the batch.

## 1. Write what isn't recorded

Go back over the conversation since the last checkpoint, `/clear` or `/compact`, and write each of these that the
docs don't already hold, where the project keeps it:

- results, measurements, and what the user saw and said about them;
- decisions, including ones made in passing, and ideas ruled out, each with its reason;
- files, tools and deployed builds that changed;
- questions waiting on the user, and things noticed but not acted on.

Search the docs before writing an item, since it may have been recorded when it came up. Write for a reader without
this conversation, with real paths, names and values.

In a `docs/state/` project, bring `tasks.json`, `tests.json` and `environment.json` up to date. Then update
`docs/status.md`, replacing lines that have moved on: under Half done, put the exact next action, the files it touches,
and anything tried that failed. In any other project, write the next action in its status doc. If it has none, don't
create one: put the next action in the `/compact` line in step 3.

## 2. Check and commit

- In a `docs/state/` project, run `python -X utf8 "${CLAUDE_PLUGIN_ROOT}/scripts/check_state.py"` from the project
  directory and fix its errors.
- Run `git status`, and commit this session's changes under the project's and user's git rules. Leave out scratch and
  build output, and ask before including changes this session didn't make. Unfinished code can be committed if it
  builds; otherwise leave it uncommitted and say so under Half done.
- Don't start the commit subject with `Wrap up:`. Wrap-up uses that to find where its review starts.

## 3. Hand back

Pick one command:

- **`/clear`** when the next action can be done from the docs alone.
- **`/compact`** when a background agent or command is still running, a discussion or tuning round is unfinished, the
  project has no doc that a new session reads at startup, or you are unsure. Write the whole line for the user to
  paste: `/compact Keep: ` followed by the open discussion, the next action and any running agents. Leave out what the
  docs now hold.

Reply in at most five lines: what was saved and the commit hash, anything left uncommitted, the command with the reason
for it, and `then: ` with a message the user can send to carry on, such as `then: continue with <task id>`. The user has
to type the command: a skill can't run it.
