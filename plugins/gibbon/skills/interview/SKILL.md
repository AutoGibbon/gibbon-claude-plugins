---
name: interview
description: Interview the user to settle decisions - one short question at a time, their answers recorded verbatim as they come, and questions of fact sent to background subagents while the interview carries on. Use when the user says "interview me", "let's do the interview", "grill me", or starts a task whose done_when says it is held as an interview, and when another gibbon skill surveys a workstream with the user. Not for a question Claude needs answered to carry on with other work.
---

# Interview

Settle decisions by asking the user, one question at a time, and keep their answers as the record the results are
built from. The user decides; Claude asks, records and looks up facts.

## 1. Set up

- Know what the interview settles: the task's `done_when`, or the workstream's goal when charting. If there is
  neither, agree it with the user first, in one question.
- Read what the interview touches: the task's `detail` doc and its "To settle" list, the workstream doc's "Not yet
  specified" list, the open questions in the findings docs, earlier interview files, and the docs the project designs
  or reviews against (as `CLAUDE.md` or the detail doc names them), at least their sections on the topic. Don't ask
  what is already recorded.
- Find the record file. In a project with `docs/state/`, it is `interviews/<task-id>.md`, or `<workstream-id>.md` for
  a chart, beside the workstream's detail doc, as "Interviews" in
  `${CLAUDE_PLUGIN_ROOT}/skills/project-scaffold/layout.md` says. Elsewhere, ask the user where it goes. Create it
  with a title, a line saying what the interview settles, and the date.
- Resuming an interview from an earlier session: read its record file, carry on from the last answer, and mention
  its deferred questions.

## 2. Ask

- Ask one question per message, in a sentence or two. Add context only where the user can't answer without it, and
  link to a doc for anything longer. Say why you ask only when it isn't obvious.
- Ask open questions where the user's own words matter, such as how something should look, feel or behave. Offer
  options only where the choices are known and few, with your recommendation when you have one.
- Never answer a question for the user, and don't treat a suggestion as settled until they accept it.
- The user can defer a question, to think it over while answering others. Note it under "Deferred" at the end of the
  record file and move on. Ask it again when the user says they're ready, or once the other questions are done; a
  question still deferred when the interview ends stays in that list for the next session. A question the user
  leaves unanswered without deferring it is treated the same way.
- Follow the thread an answer opens before moving on, within what the interview settles. When charting, the chart
  skill limits this to stating the decision. Note anything beyond that for another task, or as out of scope.

## 3. Record as you go

- After each answer, append it verbatim to the record file under the question that prompted it. The question can be
  shortened; the answer isn't tidied.
- Write each result into the topic doc the task fills as soon as it is settled, not at the end, and link to the
  interview file. Where the topic doc and the interview file disagree, the interview file is right.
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
  question confirms both. Record the confirmation in the record file, then make the confirmed task changes; drop any
  the user rejects.
- In a project with `docs/state/`, the task's `evidence` names the interview file and the topic doc sections it
  filled. Then suggest `gibbon:wrap-up`.
