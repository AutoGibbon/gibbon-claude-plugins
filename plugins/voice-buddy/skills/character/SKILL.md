---
description: Switch voice-buddy's character, mix several at random, or list the characters available
argument-hint: "[name, name, ...]"
disable-model-invocation: true
allowed-tools: Bash(python -X utf8 "${CLAUDE_PLUGIN_ROOT}/scripts/voice_buddy.py" *)
---
!`python -X utf8 "${CLAUDE_PLUGIN_ROOT}/scripts/voice_buddy.py" character "$ARGUMENTS"`

Reply with only the text above. Run no tools.
