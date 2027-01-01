"""Write lines with voice-buddy's own code and score them against rubric.md.

Usage:
  score.py [character]   write two lines for each item in news.json and score them. character is a name or file path,
                         rocky by default
  score.py --calibrate   check that the judge still scores book lines above fakes

Uses the writer model and max_characters from ~/.claude/voice-buddy/config.json. The judge is Opus, through claude -p.
Plays no sound. Each run is saved in results/, which git ignores.
"""

import json
import os
import random
import re
import shutil
import subprocess
import sys
import tempfile
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE.parents[1] / "plugins" / "voice-buddy" / "scripts"))
import voice_buddy as vb  # noqa: E402

ROCKY = ["grammar", "literal", "direct", "feeling", "his", "simple"]
CHECKS = ["true", "told", "fair"]
JUDGE = "opus"
BATCH = 24


def ask_judge(text):
    """Return the judge's list of marks for the numbered lines in text, trying up to three times."""
    env = {**os.environ, "CLAUDE_CODE_DISABLE_CLAUDE_MDS": "1"}
    command = [
        shutil.which("claude"), "-p", "--model", JUDGE, "--tools", "", "--strict-mcp-config",
        "--no-session-persistence", "--settings", '{"disableAllHooks": true}',
        "--system-prompt", (HERE / "rubric.md").read_text(encoding="utf-8"),
    ]  # fmt: skip
    for _ in range(3):
        result = subprocess.run(
            command, input=text, capture_output=True, encoding="utf-8", cwd=tempfile.gettempdir(), env=env, timeout=170
        )
        match = re.search(r"\[.*\]", result.stdout, re.S)
        try:
            marks = json.loads(match[0])
            if len(marks) == len(text.splitlines()):
                return marks
        except (TypeError, ValueError):
            pass
    raise RuntimeError(f"no usable marks: {(result.stdout + result.stderr)[:300]}")


def form(line):
    """Return 1 if line has at most 20 words, ends every question in "question?" and has no contraction, else 0."""
    questions = re.findall(r"[^.!?…]+\?", line)
    short = len(re.findall(r"[\w'’]+", line)) <= 20
    tagged = all(re.search(r"\bquestion\?$", q, re.I) for q in questions)
    return int(short and tagged and not re.search(r"\b\w+(n['’]t|['’](re|ll|ve|m))\b", line))


def score(items):
    """Return the marks for each (news, line) in items, in order. news is "" for a line without any."""
    order = random.Random(1).sample(range(len(items)), len(items))
    parts = [order[i : i + BATCH] for i in range(0, len(order), BATCH)]

    def judge(part):
        rows = [(f"News: {items[i][0]} " if items[i][0] else "") + f"Line: {items[i][1]}" for i in part]
        return ask_judge("\n".join(f"{n}. {row}" for n, row in enumerate(rows, 1)))

    marks = [None] * len(items)
    with ThreadPoolExecutor(6) as pool:
        for part, found in zip(parts, pool.map(judge, parts)):
            for i, mark in zip(part, found):
                marks[i] = {**{k: int(mark[k]) for k in ROCKY + CHECKS}, "form": form(items[i][1])}
    return marks


def total(mark):
    """Return the Rocky score, 0 to 7."""
    return sum(mark[k] for k in ROCKY) + mark["form"]


def mean(values):
    """Return the mean of values."""
    values = list(values)
    return sum(values) / len(values)


def calibrate():
    """Print how often a book line outscores a fake, and the mean score of each group."""
    sets = json.loads((HERE / "calibration.json").read_text(encoding="utf-8"))
    marks = score([("", line) for group in ("book", "fake") for line in sets[group]])
    book, fake = [[total(m) for m in part] for part in (marks[: len(sets["book"])], marks[len(sets["book"]) :])]
    wins = mean((b > f) + 0.5 * (b == f) for b in book for f in fake)
    print(f"book {mean(book):.2f}, fakes {mean(fake):.2f}, book line wins {wins:.0%} of pairs")


def main(name):
    """Write and score lines for the character called name, and print and save the results."""
    config = vb.load_config()
    efforts = vb.EFFORTS.read_text() if vb.EFFORTS.exists() else "{}"
    # Work in a temporary folder, so that the live plugin's log and cooldown are left alone.
    vb.CACHE = Path(tempfile.mkdtemp(prefix="voice-buddy-eval-"))
    vb.LOG, vb.LAST_LINE, vb.EFFORTS = (vb.CACHE / n for n in ("log", "last_line.json", "model_efforts.json"))
    vb.EFFORTS.write_text(efforts)
    bundled = vb.BUNDLED_CHARACTERS / f"{name}.md"
    character = vb.load_character(str(bundled if bundled.is_file() else Path(name).resolve()))
    model = character.get("writer_model") or config["writer_model"]
    news = json.loads((HERE / "news.json").read_text(encoding="utf-8"))
    jobs = [(kind, text) for kind, texts in news.items() for text in texts for _ in range(2)]

    def write(job):
        kind, summary = job
        event = "UserPromptSubmit" if kind in ("greeting", "return") else kind
        occasion, label = vb.occasion_for(event, time.time(), 18000 if kind == "return" else None)
        line, _ = vb.write_line(character, summary, model, int(config["max_characters"]), occasion, label)
        return re.sub(r"\s+", " ", re.sub(r"\[[^\]]*\]", "", line)).strip()

    with ThreadPoolExecutor(8) as pool:
        lines = list(pool.map(write, jobs))
    marks = score([(summary, line) for (_, summary), line in zip(jobs, lines)])
    passed = [all(m[k] for k in CHECKS) for m in marks]
    for (kind, summary), line, mark, good in zip(jobs, lines, marks, passed):
        print(f"{total(mark)} {'' if good else 'X ' + ','.join(k for k in CHECKS if not mark[k])} | {summary} | {line}")
    print(f"\n{name}, {model}, {len(lines)} lines:", end=" ")
    print(f"Rocky score {mean(map(total, marks)):.2f} of 7, passes {mean(passed):.0%}")
    print("  ".join(f"{k} {mean(m[k] for m in marks):.0%}" for k in [*ROCKY, "form", *CHECKS]))
    runs = Counter()
    for line in lines:
        words = re.findall(r"[a-z']+", line.lower())
        runs.update({" ".join(words[i : i + 3]) for i in range(len(words) - 2)})
    print("most repeated:", ", ".join(f"{run} ({n})" for run, n in runs.most_common(6)))
    saved = [{"kind": k, "news": s, "line": x, **m} for (k, s), x, m in zip(jobs, lines, marks)]
    (HERE / "results").mkdir(exist_ok=True)
    path = HERE / "results" / f"{time.strftime('%Y%m%d-%H%M%S')}-{Path(name).stem}.json"
    path.write_text(json.dumps(saved, indent=1, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    if sys.argv[1:] == ["--calibrate"]:
        calibrate()
    else:
        main(sys.argv[1] if len(sys.argv) > 1 else "rocky")
