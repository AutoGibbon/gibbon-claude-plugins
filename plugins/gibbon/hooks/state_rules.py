"""The changes to docs/state/tasks.json and tests.json that the project state layout reserves for the user: adding or
removing a task, changing a task field other than CLAUDE_TASK_FIELDS, removing a test, or changing the checks of a
test that has run. Used by post_state_check.py.
"""

# Task fields Claude may change without asking; the layout reserves every other change for the user.
CLAUDE_TASK_FIELDS = {"status", "evidence", "blocked_by", "next", "updated"}
NOT_RUN = ("planned", "not_run")
ENTRIES = {"tasks.json": "items", "tests.json": "tests"}


def by_id(entries):
    return {e.get("id"): e for e in entries if isinstance(e, dict)}


def task_changes(before, after):
    """Return a description of each reserved change between two parsed tasks.json files."""
    b, a = by_id(before.get("items", [])), by_id(after.get("items", []))
    changes = [f"removed task {i}" for i in sorted(b.keys() - a.keys(), key=str)]
    changes += [f"added task {i}" for i in sorted(a.keys() - b.keys(), key=str)]
    for i in sorted(b.keys() & a.keys(), key=str):
        fields = sorted(k for k in (b[i].keys() | a[i].keys()) - CLAUDE_TASK_FIELDS if b[i].get(k) != a[i].get(k))
        if fields:
            changes.append(f"changed {', '.join(fields)} of task {i}")
    return changes


def test_changes(before, after):
    """Return a description of each reserved change between two parsed tests.json files."""
    b, a = by_id(before.get("tests", [])), by_id(after.get("tests", []))
    changes = [f"removed test {i}" for i in sorted(b.keys() - a.keys(), key=str)]
    for i in sorted(b.keys() & a.keys(), key=str):
        if b[i].get("status") not in NOT_RUN and b[i].get("checks") != a[i].get("checks"):
            changes.append(f"changed the checks of test {i}, which had run")
    return changes


def reserved_changes(name, before, after):
    """Return the reserved changes between two parsed versions of the state file called name."""
    return (task_changes if name == "tasks.json" else test_changes)(before, after)


def changed_ids(name, before, after):
    """Return the ids of entries that differ between two parsed versions of the state file called name."""
    b, a = by_id(before.get(ENTRIES[name], [])), by_id(after.get(ENTRIES[name], []))
    return {i for i in b.keys() | a.keys() if b.get(i) != a.get(i)}
