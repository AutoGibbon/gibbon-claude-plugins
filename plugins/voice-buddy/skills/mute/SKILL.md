---
description: Mute or unmute voice-buddy
argument-hint: "[on|off]"
disable-model-invocation: true
allowed-tools: Bash(python -X utf8 "${CLAUDE_PLUGIN_ROOT}/scripts/voice_buddy.py" *)
---
!`python -X utf8 "${CLAUDE_PLUGIN_ROOT}/scripts/voice_buddy.py" mute "$ARGUMENTS"`

Reply with only the line above. Run no tools.
