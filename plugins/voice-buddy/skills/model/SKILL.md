---
description: Set the model that writes voice-buddy's lines, haiku or an OpenRouter ID, or show the current one
argument-hint: "[model]"
disable-model-invocation: true
allowed-tools: Bash(python -X utf8 "${CLAUDE_PLUGIN_ROOT}/scripts/voice_buddy.py" *)
---
!`python -X utf8 "${CLAUDE_PLUGIN_ROOT}/scripts/voice_buddy.py" model "$ARGUMENTS"`

Reply with only the text above. Run no tools.
