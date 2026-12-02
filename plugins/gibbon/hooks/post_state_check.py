"""After an Edit, MultiEdit, Write or Bash call that changed one of docs/state/'s JSON files or docs/status.md, report
to Claude the state check's errors, its warnings on the entries the call changed, and each change the layout reserves
for the user; show the user a one-line notice for each file with reserved changes.

Run by the gibbon plugin's PostToolUse hook with the tool call as JSON on stdin. Compares the state files with what
pre_state_stamp.py recorded before the call, and exits 0 at once when none changed or nothing was recorded. The
earlier text of a file with reserved changes is saved to a temp file, for Claude to restore what the user didn't
agree to. With reserved changes it prints JSON output; otherwise it exits 2 with the report on stderr, or 0 when there
is nothing to report.
"""

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "scripts"))
sys.path.insert(0, str(HERE))

from pre_state_stamp import mtimes, stamp_path  # noqa: E402
from state_rules import changed_ids, reserved_changes  # noqa: E402


def grouped(messages, shown=5):
    """Return messages with those that differ only in their "<file> <id>:" id merged into one line naming up to
    shown ids and how many more, so a change that breaks many entries the same way reports it once."""
    groups = {}
    for m in messages:
        head, sep, rest = m.partition(": ")
        parts = head.split(" ")
        key = (parts[0], rest) if sep and len(parts) == 2 else (m, None)
        groups.setdefault(key, []).append(parts[-1])
    lines = []
    for (name, rest), ids in groups.items():
        if rest is None:
            lines.append(name)
        elif len(ids) == 1:
            lines.append(f"{name} {ids[0]}: {rest}")
        else:
            more = f" and {len(ids) - shown} more" if len(ids) > shown else ""
            lines.append(f"{name} {', '.join(ids[:shown])}{more}: {rest}")
    return lines


def compare(state, before_texts, stamp):
    """Return ({(file name, id)} of changed entries, [(file name, [reserved changes], saved copy)]) between the texts
    recorded before the call and the files now, saving the earlier text of each file with reserved changes."""
    touched, reserved = set(), []
    for name, old_text in (before_texts or {}).items():
        try:
            new_text = (state / name).read_text(encoding="utf-8")
            if new_text == old_text:
                continue
            before, after = json.loads(old_text), json.loads(new_text)
        except (OSError, ValueError):
            continue
        touched |= {(name, i) for i in changed_ids(name, before, after)}
        changes = reserved_changes(name, before, after)
        if changes:
            saved = stamp.with_name(f"{stamp.stem}-before-{name}")
            saved.write_text(old_text, encoding="utf-8")
            reserved.append((name, changes, saved))
    return touched, reserved


def main():
    event = json.loads(sys.stdin.buffer.read().decode("utf-8"))
    stamp = stamp_path(event)
    try:
        before = json.loads(stamp.read_text(encoding="utf-8"))
        state = Path(before["state"])
    except (OSError, ValueError, KeyError, TypeError):
        return 0
    stamp.unlink(missing_ok=True)
    if not state.is_dir() or mtimes(state) == before.get("mtimes"):
        return 0

    import check_state

    touched, reserved = compare(state, before.get("texts"), stamp)
    errors, warnings, _, _ = check_state.check(state.parent.parent)
    warnings = [w for w in warnings if tuple(w.split(":", 1)[0].split(" ", 1)) in touched]
    lines = []
    if errors:
        lines += ["docs/state errors; fix these now:"] + [f"  - {e}" for e in grouped(errors)]
    if warnings:
        lines += ["Warnings on the entries this call changed; tell the user rather than filling these in:"]
        lines += [f"  - {w}" for w in grouped(warnings)]
    if not reserved:
        if not lines:
            return 0
        print("\n".join(lines), file=sys.stderr)
        return 2

    for name, changes, saved in reserved:
        lines.append(
            f"{name}: {'; '.join(changes)}. Reserved for the user: keep it if they agreed to it in this conversation, "
            f"otherwise restore it from {saved} and ask them."
        )
    out = {"systemMessage": "\n".join(f"gibbon: {name}: {'; '.join(changes)}" for name, changes, _ in reserved)}
    if errors or warnings:
        out.update(decision="block", reason="\n".join(lines))
    else:
        out["hookSpecificOutput"] = {"hookEventName": "PostToolUse", "additionalContext": "\n".join(lines)}
    print(json.dumps(out))
    return 0


if __name__ == "__main__":
    sys.exit(main())
