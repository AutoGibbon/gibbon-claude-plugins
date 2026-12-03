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
    """Return {(id, change)} for each reserved change between two parsed tasks.json files, where change is "removed",
    "added" or the name of a changed field."""
    b, a = by_id(before.get("items", [])), by_id(after.get("items", []))
    changes = {(i, "removed") for i in b.keys() - a.keys()} | {(i, "added") for i in a.keys() - b.keys()}
    for i in b.keys() & a.keys():
        changes |= {(i, k) for k in (b[i].keys() | a[i].keys()) - CLAUDE_TASK_FIELDS if b[i].get(k) != a[i].get(k)}
    return changes


def test_changes(before, after):
    """Return {(id, change)} for each reserved change between two parsed tests.json files, where change is "removed"
    or "checks"."""
    b, a = by_id(before.get("tests", [])), by_id(after.get("tests", []))
    changes = {(i, "removed") for i in b.keys() - a.keys()}
    for i in b.keys() & a.keys():
        if b[i].get("status") not in NOT_RUN and b[i].get("checks") != a[i].get("checks"):
            changes.add((i, "checks"))
    return changes


def describe(name, changes):
    """Return a line for each entry in the {(id, change)} set changes to the state file called name."""
    kind = "task" if name == "tasks.json" else "test"
    fields = {}
    for i, change in changes:
        fields.setdefault(i, []).append(change)
    lines = []
    for i in sorted(fields, key=str):
        found = fields[i]
        lines += [f"{c} {kind} {i}" for c in ("removed", "added") if c in found]
        rest = sorted(c for c in found if c not in ("removed", "added"))
        if rest and kind == "test":
            lines.append(f"changed the checks of test {i}, which had run")
        elif rest:
            lines.append(f"changed {', '.join(rest)} of task {i}")
    return lines


def reserved_changes(name, before, after, base=None):
    """Return a description of each reserved change between two parsed versions of the state file called name.
    With base, the version at the last commit, leave out changes that make an entry match base again, so restoring a
    value isn't reported."""
    rule = task_changes if name == "tasks.json" else test_changes
    changes = rule(before, after)
    if base is not None:
        changes &= rule(base, after)
    return describe(name, changes)


def changed_ids(name, before, after):
    """Return the ids of entries that differ between two parsed versions of the state file called name."""
    b, a = by_id(before.get(ENTRIES[name], [])), by_id(after.get(ENTRIES[name], []))
    return {i for i in b.keys() | a.keys() if b.get(i) != a.get(i)}
