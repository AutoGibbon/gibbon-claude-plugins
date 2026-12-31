---
description: Set voice-buddy's volume and play a sample, or show the current volume
argument-hint: "[0-100]"
disable-model-invocation: true
allowed-tools: Bash(python -X utf8 "${CLAUDE_PLUGIN_ROOT}/scripts/voice_buddy.py" *)
---
!`python -X utf8 "${CLAUDE_PLUGIN_ROOT}/scripts/voice_buddy.py" volume "$ARGUMENTS"`

Reply with only the line above. Run no tools.
