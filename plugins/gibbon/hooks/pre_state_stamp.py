"""Record the modification times of docs/state/'s JSON files and docs/status.md, the text of tasks.json and
tests.json, and the commit at HEAD, before an Edit, MultiEdit, Write or Bash call, for post_state_check.py.

Run by the gibbon plugin's PreToolUse hook with the tool call as JSON on stdin. Writes them to a file in the temp
directory named after the tool call. Writes nothing for an edit outside docs/state/ and docs/status.md, or for a
Bash call in a directory without docs/state/. Always exits 0.
"""

import json
import subprocess
import sys
import tempfile
from pathlib import Path

from state_rules import ENTRIES


def state_dir(cwd):
    """Return the docs/state directory of cwd or its nearest parent that has one, or None."""
    for d in [cwd, *cwd.parents]:
        if (d / "docs" / "state").is_dir():
            return d / "docs" / "state"
    return None


def edited_state_dir(path):
    """Return the docs/state directory an edit to path changes, or None if path is neither in it nor
    docs/status.md beside it."""
    if path.parent.parts[-2:] == ("docs", "state"):
        return path.parent
    if path.name == "status.md" and path.parent.name == "docs" and (path.parent / "state").is_dir():
        return path.parent / "state"
    return None


def mtimes(state):
    """Return {path: modification time in ns} for each JSON file in state and for docs/status.md beside it."""
    files = sorted(state.glob("*.json")) + [p for p in [state.parent / "status.md"] if p.is_file()]
    return {str(p): p.stat().st_mtime_ns for p in files}


def texts(state):
    """Return {file name: text} for the state files whose entries are checked: tasks.json and tests.json."""
    return {n: (state / n).read_text(encoding="utf-8") for n in ENTRIES if (state / n).is_file()}


def head(state):
    """Return the commit at HEAD of the repo holding state, or None outside a repo or before its first commit."""
    result = subprocess.run(["git", "-C", str(state), "rev-parse", "HEAD"], check=False, capture_output=True, text=True)
    return result.stdout.strip() if result.returncode == 0 else None


def stamp_path(event):
    """Return the temp file that holds what was recorded before the tool call in event."""
    key = f"{event.get('session_id', 'none')}-{event.get('tool_use_id', 'none')}"
    return Path(tempfile.gettempdir()) / f"gibbon-state-{key}.json"


def main():
    event = json.loads(sys.stdin.buffer.read().decode("utf-8"))
    if event.get("tool_name") == "Bash":
        state = state_dir(Path(event.get("cwd") or "."))
    else:
        state = edited_state_dir(Path(event.get("tool_input", {}).get("file_path", "")))
    if state is not None and state.is_dir():
        stamp = {"state": str(state), "mtimes": mtimes(state), "texts": texts(state), "head": head(state)}
        stamp_path(event).write_text(json.dumps(stamp), encoding="utf-8")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception:  # Never block a tool call because the stamp failed; the post check then has nothing to compare.
        sys.exit(0)
