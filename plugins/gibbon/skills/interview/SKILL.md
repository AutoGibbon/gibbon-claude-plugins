---
name: interview
description: Interview the user to settle decisions - one short question at a time, each result written into the doc it settles as it comes, and questions of fact sent to background subagents while the interview carries on. Use when the user says "interview me", "let's do the interview", "grill me", or starts a task whose done_when says it is held as an interview, and when another gibbon skill surveys a workstream with the user. Not for a question Claude needs answered to carry on with other work.
---

# Interview

Settle decisions by asking the user, one question at a time, and write each result where it is used. The user
decides; Claude asks, records and looks up facts.

## 1. Set up

- Know what the interview settles: the task's `done_when`, or the workstream's goal when charting. If there is
  neither, agree it with the user first, in one question.
- Read what the interview touches: the task's `detail` doc and its "To settle" list, the workstream doc's "Not yet
  specified" list, the open questions in the findings docs, and the docs the project designs or reviews against (as
  `CLAUDE.md` or the detail doc names them), at least their sections on the topic. Don't ask what is already recorded.
- Find the topic doc the results go in: in a project with `docs/state/`, the doc the task's `detail` points to, or
  the workstream's README for a chart. Elsewhere, ask the user where the results go.
- Resuming an interview from an earlier session: carry on from the topic doc's "To settle" list, and mention its
  deferred questions.

## 2. Ask

- Ask one question per message, in a sentence or two. Add context only where the user can't answer without it, and
  link to a doc for anything longer. Say why you ask only when it isn't obvious.
- Ask open questions where the user's own words matter, such as how something should look, feel or behave. Offer
  options only where the choices are known and few, with your recommendation when you have one.
- Never answer a question for the user, and don't treat a suggestion as settled until they accept it.
- The user can defer a question, to think it over while answering others. Note it in the topic doc's "To settle"
  list, marked deferred, and move on. Ask it again when the user says they're ready, or once the other questions are
  done; a question still deferred when the interview ends stays in that list for the next session. A question the
  user leaves unanswered without deferring it is treated the same way.
- Follow the thread an answer opens before moving on, within what the interview settles. When charting, the chart
  skill limits this to stating the decision. Note anything beyond that for another task, or as out of scope.

## 3. Record as you go

- Write each result into the topic doc as soon as the user settles it, not at the end, and take it off the "To
  settle" list. Where the user's own wording matters, such as how something should look, feel or behave, quote it.
- Write the reason behind a result where a later reader would otherwise reopen the question, such as a measurement
  or trade-off that decided it.
- When an answer changes another task, or the workstream's "Not yet specified" list, note it for the read-back.

## 4. Facts during the interview

- When a question needs a fact from the code, the project's or game's files, or the web, send it to a background
  subagent (Agent tool with `run_in_background`). Give it the question, the files and docs to start from, and the
  instruction to report what it finds and change no files. Carry on with another question meanwhile. Using this
  skill is the user's standing request for these subagents.
- When it reports, record the result in its findings doc, marked as the project requires (in a `docs/state/`
  project, Verified with the build, or Hypothesis with a confidence), then take up the question that waited on it.
- A fact that needs the game or app running is a test for the user, not subagent work: propose it as a task, and
  leave the question that waits on it open.

## 5. End

- Stop when the interview's `done_when` is met, when the user says so, or when every remaining question is deferred
  or waits on a fact or a test. A task with deferred questions its `done_when` needs isn't done.
- Read back the settled results in a few lines and ask the user to confirm them. In a project with `docs/state/`,
  follow them with "Task changes these answers imply": a line per task the answers add, remove or reword, giving the
  new `title`, `done_when` or `depends_on` in full, and the workstream's "Not yet specified" changes. Leave out
  `status`, `evidence`, `next` and the other fields Claude manages, and the block when there is nothing to list. One
  question confirms both. Correct the topic doc where the user corrects the read-back, then make the confirmed task
  changes; drop any the user rejects.
- When the interview stops before its `done_when` is met, leave the open questions in the topic doc's "To settle"
  list, with any proposal the user hasn't answered, so the next session can carry on from there.
- In a project with `docs/state/`, the task's `evidence` names the topic doc sections it filled and the date the user
  confirmed the read-back. Then suggest `gibbon:wrap-up`.
