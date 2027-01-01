# gibbon marketplace

Claude Code plugins, one folder each under `plugins/`. [`README.md`](README.md) lists them and says how to install and
add one.

Read [`docs/status.md`](docs/status.md) before starting work: it says what is in progress and what to do next. Keep it
current when work moves on.

- Claude Code reads the installed plugins straight from this folder, so a saved change to a hook script is live at
  once.
- Bump `version` in the plugin's `.claude-plugin/plugin.json` when committing a change to it.
- Check a plugin with `claude plugin validate plugins/<name>`, and a mod's tests with `claude plugin test
  plugins/<name>`.
