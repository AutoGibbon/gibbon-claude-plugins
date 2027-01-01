---
description: Open a terminal window to chat aloud with a voice-buddy character
argument-hint: "[name]"
disable-model-invocation: true
allowed-tools: Bash(python -X utf8 "${CLAUDE_PLUGIN_ROOT}/scripts/voice_buddy.py" *)
---
!`python -X utf8 "${CLAUDE_PLUGIN_ROOT}/scripts/voice_buddy.py" open-talk "$ARGUMENTS"`

Reply with only the text above. Run no tools.
