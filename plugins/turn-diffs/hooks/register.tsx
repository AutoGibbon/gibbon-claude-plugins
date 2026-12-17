import { atom, read, update } from "claude-code";
import type { EngineInterface, Register, ToolResultOf, UiPressArgument } from "claude-code";

import type { EditRecord, FileChange, OpenTurn, TurnSummary } from "../types";

const turn = atom({ plugin: "turn-diffs", key: "turn" } as const, null as OpenTurn | null);
const summaries = atom({ plugin: "turn-diffs", key: "summaries" } as const, [] as TurnSummary[]);
const expanded = atom({ plugin: "turn-diffs", key: "expanded" } as const, [] as string[]);

const FILE_TOOLS = new Set(["Edit", "Write", "NotebookEdit"]);
// More files than this collapse into one expandable line.
const MAX_LISTED = 5;
const MAX_SUMMARIES = 50;
// Characters of hunks kept per file; a tree draws at most 100,000 in all.
const MAX_HUNK_CHARS = 20_000;
// Characters of a file's original content kept for an editor diff, for files outside the snapshot.
const MAX_ORIGINAL_CHARS = 256_000;
// How long a tool call waits for the turn-start snapshot before it runs anyway.
const SNAPSHOT_WAIT_MS = 5_000;
// Theme keys, so the counts follow the person's theme on every surface.
const ADDED_COLOR = "success";
const REMOVED_COLOR = "error";
// Colours of the areas a turn changed, in list order; red and green stay with the counts.
const AREA_COLORS = ["blue", "yellow", "magenta", "cyan"] as const;

// The turn-start snapshot in flight; a tool call waits for it so the snapshot predates the turn's changes.
let pending: Promise<void> | undefined;

/** Return `path` with `/` separators and a lowercase drive letter, so tool paths and git paths compare equal. */
const norm = (path: string) => path.replace(/\\/g, "/").replace(/^([A-Za-z]):/, (d) => d.toLowerCase());

/** Remove the control characters a `Code` or `Text` refuses, keeping tab and newline. */
const clean = (text: string) => text.replace(/\r/g, "").replace(/[\x00-\x08\x0b-\x1f\x7f]/g, "");

/** Count the `+` and `-` lines of unified-diff `hunks`. */
function count(hunks: string) {
  let added = 0;
  let removed = 0;
  for (const line of hunks.split("\n")) {
    if (line.startsWith("+")) added += 1;
    else if (line.startsWith("-")) removed += 1;
  }

  return { added, removed };
}

/** Cut `hunks` to the whole hunks that fit in MAX_HUNK_CHARS. */
function cap(hunks: string) {
  if (hunks.length <= MAX_HUNK_CHARS) return hunks;
  const kept: string[] = [];
  let size = 0;
  for (const hunk of hunks.split(/^(?=@@ )/m)) {
    if (size + hunk.length > MAX_HUNK_CHARS) break;
    kept.push(hunk);
    size += hunk.length;
  }

  return kept.join("");
}

type Patch = ToolResultOf<"Edit">["structuredPatch"];

/** Write `patch` as unified-diff hunks. */
const toHunks = (patch: Patch) =>
  patch.map((h) => `@@ -${h.oldStart},${h.oldLines} +${h.newStart},${h.newLines} @@\n${h.lines.join("\n")}`).join("\n");

/** The repository holding the session's working directory, and its real index. */
type Repo = { root: string; index: string };

/** Run git in the session's working directory with paths unquoted; rejects only when git cannot start. */
const git = ($: EngineInterface, args: string[], env?: Record<string, string>) =>
  $.process.run(["git", "-c", "core.quotePath=false", ...args], { env, timeoutMs: 60_000 });

/** Find the repository at the session's working directory, or undefined outside git. */
async function findRepo($: EngineInterface): Promise<Repo | undefined> {
  const out = await git($, ["rev-parse", "--path-format=absolute", "--show-toplevel", "--git-path", "index"]);
  if (out.exitCode !== 0) return undefined;
  const [root, index] = out.stdout.trim().split("\n");
  if (root === undefined || index === undefined) return undefined;

  return { root: norm(root), index };
}

/**
 * Pick the session's folder for the scratch index and the editor diff's turn-start files, outside the git folder:
 * `turn-diffs` in the scratchpad, else a per-session folder in the OS temp folder; undefined when neither is known.
 */
async function workFolder($: EngineInterface): Promise<string | undefined> {
  const info = await $.session.info();
  if (info.scratchpadDir !== undefined && info.scratchpadDir !== "") return `${norm(info.scratchpadDir)}/turn-diffs`;
  const temp =
    (await $.env.get("TMPDIR")) ??
    (await $.env.get("TEMP")) ??
    (await $.env.get("TMP")) ??
    (info.platform === "windows" ? undefined : "/tmp");
  if (temp === undefined || temp === "") return undefined;
  const session = info.transcriptPath.replace(/^.*[\\/]/, "").replace(/\.[^.]*$/, "") || "session";

  return `${norm(temp).replace(/\/$/, "")}/turn-diffs/${session}`;
}

/** Snapshot the repository's files, untracked included, into a tree, leaving the real index alone. */
async function snapshot($: EngineInterface, repo: Repo): Promise<string | undefined> {
  const folder = await workFolder($);
  if (folder === undefined) return undefined;
  const scratch = `${folder}/snapshot.index`;
  // A copy of the real index lets `git add` skip hashing files whose stat data is unchanged.
  await $.fs.copy(repo.index, scratch).catch(() => undefined);
  const env = { GIT_INDEX_FILE: scratch };
  try {
    // `:/` is the repository root; `.` makes `git add` fail when the working directory is ignored.
    if ((await git($, ["add", "-A", "--", ":/"], env)).exitCode !== 0) return undefined;
    const tree = await git($, ["write-tree"], env);

    return tree.exitCode === 0 ? tree.stdout.trim() : undefined;
  } finally {
    await $.fs.remove(scratch).catch(() => undefined);
  }
}

/** One file of a tree diff, keyed by its absolute normalized path. */
type TreeChange = { rel: string; added: number; removed: number; isBinary: boolean; hunks: string };

/** Diff the trees `from` and `to` across the repository, by absolute normalized path. */
async function diffTrees($: EngineInterface, repo: Repo, from: string, to: string) {
  const changes = new Map<string, TreeChange>();
  const stat = await git($, ["diff", "--numstat", "-z", "--no-renames", from, to, "--", ":/"]);
  if (stat.exitCode !== 0) return changes;
  for (const record of stat.stdout.split("\0")) {
    const [added, removed, ...rest] = record.split("\t");
    const rel = rest.join("\t");
    if (rel === "") continue;
    const isBinary = added === "-";
    changes.set(`${repo.root}/${rel}`, {
      rel,
      added: isBinary ? 0 : Number(added),
      removed: isBinary ? 0 : Number(removed),
      isBinary,
      hunks: "",
    });
  }

  const patch = await git($, ["diff", "--no-color", "--no-ext-diff", "--no-renames", "-U3", from, to, "--", ":/"]);
  for (const chunk of patch.stdout.split(/^diff --git /m)) {
    const to = /^\+\+\+ (?:b\/)?(.*)$/m.exec(chunk)?.[1];
    const from = /^--- (?:a\/)?(.*)$/m.exec(chunk)?.[1];
    const rel = (to === undefined || to === "/dev/null" ? from : to)?.replace(/^"|"$/g, "");
    const at = chunk.search(/^@@ /m);
    const change = rel === undefined ? undefined : changes.get(`${repo.root}/${rel}`);
    if (change !== undefined && at >= 0) change.hunks = clean(chunk.slice(at)).trimEnd();
  }

  return changes;
}

/** List the files the finished turn `open` changed, net per file inside the repository, per call outside it. */
async function collect($: EngineInterface, open: OpenTurn): Promise<FileChange[]> {
  const info = await $.session.info();
  const hidden = [
    info.scratchpadDir,
    info.configRoot && `${info.configRoot}/projects`,
    info.configRoot && `${info.configRoot}/plans`,
  ]
    .filter((one): one is string => one !== undefined && one !== "")
    .map((one) => `${norm(one).toLowerCase()}/`);
  const isHidden = (path: string) => hidden.some((one) => path.toLowerCase().startsWith(one));

  const edits = new Map<string, EditRecord[]>();
  for (const one of open.edits) edits.set(one.path, [...(edits.get(one.path) ?? []), one]);

  const repo = open.startTree === undefined ? undefined : await findRepo($).catch(() => undefined);
  const endTree = repo === undefined ? undefined : await snapshot($, repo).catch(() => undefined);
  const tree =
    repo === undefined || endTree === undefined || open.startTree === undefined
      ? undefined
      : await diffTrees($, repo, open.startTree, endTree);

  const base = repo !== undefined && tree !== undefined ? repo.root : norm(await $.session.cwd());
  const shown = (path: string) => (path.startsWith(`${base}/`) ? path.slice(base.length + 1) : path);

  const files: FileChange[] = [];
  for (const [path, change] of tree ?? []) {
    if (isHidden(path)) continue;
    files.push({
      ...change,
      path: shown(path),
      hunks: cap(change.hunks),
      abs: path,
      before: { tree: open.startTree ?? "", rel: change.rel },
    });
  }

  for (const [path, list] of edits) {
    if (tree?.has(path) || isHidden(path)) continue;
    // The snapshot covers the repository: a file in it the tree diff left out ended as it began,
    // unless git ignores it.
    if (tree !== undefined && repo !== undefined && path.startsWith(`${repo.root}/`)) {
      const ignored = await git($, ["check-ignore", "-q", "--", path]).catch(() => undefined);
      if (ignored?.exitCode !== 0) continue;
    }
    const hunks = list
      .map((one) => one.hunks)
      .filter((one) => one !== "")
      .join("\n");
    files.push({
      path: shown(path),
      added: list.reduce((sum, one) => sum + one.added, 0),
      removed: list.reduce((sum, one) => sum + one.removed, 0),
      isBinary: false,
      hunks: cap(hunks),
      abs: path,
      before: typeof list[0]?.original === "string" ? { text: list[0].original } : null,
    });
  }

  return files;
}

/** Turn an Edit, Write or NotebookEdit result into an EditRecord, or undefined when it changed nothing. */
function toRecord(tool: string, result: unknown): EditRecord | undefined {
  if (tool === "NotebookEdit") {
    const out = result as ToolResultOf<"NotebookEdit">;
    if (out.error !== undefined) return undefined;

    return { path: norm(out.notebook_path), hunks: "", added: 0, removed: 0, original: keep(out.original_file) };
  }
  const out = result as ToolResultOf<"Edit"> | ToolResultOf<"Write">;
  if ("staged" in out && out.staged === true) return undefined;
  let hunks = toHunks(out.structuredPatch);
  // A created file may come with no patch; its whole content is the addition.
  if (hunks === "" && "type" in out && out.type === "create" && out.content !== "") {
    const lines = out.content.replace(/\n$/, "").split("\n");
    hunks = `@@ -0,0 +1,${lines.length} @@\n${lines.map((line) => `+${line}`).join("\n")}`;
  }
  hunks = clean(hunks);

  // A Write that created the file started from nothing; null elsewhere means the tool kept no original.
  const original = "type" in out && out.type === "create" ? "" : keep(out.originalFile);

  return { path: norm(out.filePath), hunks, ...count(hunks), original };
}

/** Return `text` if it is short enough to keep for an editor diff, else null. */
const keep = (text: string | null | undefined) =>
  typeof text === "string" && text.length <= MAX_ORIGINAL_CHARS ? text : null;

/**
 * Open VS Code's diff editor on `file`, its turn-start content against the file on disk; returns why it couldn't, or
 * undefined once open.
 */
async function openDiff($: EngineInterface, file: FileChange): Promise<string | undefined> {
  if (file.isBinary) return "the file is binary";
  if (file.before === null) return "its content at turn start wasn't kept";
  if (!(await $.fs.exists(file.abs))) return "the file no longer exists";
  const info = await $.session.info();
  const folder = await workFolder($);
  if (folder === undefined) return "no folder for the turn-start file";

  let text = "";
  if ("tree" in file.before) {
    // Git prunes the unreferenced snapshot in time; without it the file would show as created.
    const kept = await git($, ["cat-file", "-e", `${file.before.tree}^{tree}`]);
    if (kept.exitCode !== 0) return "git has pruned the turn-start snapshot";
    // A file the start snapshot lacks was created this turn, so it starts empty.
    const blob = await git($, ["cat-file", "--filters", `${file.before.tree}:${file.before.rel}`]);
    if (blob.exitCode === 0) text = blob.stdout;
  } else {
    text = file.before.text;
  }
  const left = `${folder}/${await $.clock.now()}/${file.abs.replace(/^.*\//, "")}`;
  await $.fs.write(left, text);

  const argv = ["code", "-r", "--diff", left, file.abs];
  // `code` is a .cmd script on Windows, which runs only through cmd.
  const run = await $.process.run(info.platform === "windows" ? ["cmd", "/c", ...argv] : argv, { timeoutMs: 15_000 });

  return run.exitCode === 0 ? undefined : `\`code --diff\` exited ${run.exitCode}`;
}

/** A folder that sets a turn's files apart, with its colour and how many of the files it holds. */
type Area = { name: string; color: (typeof AREA_COLORS)[number]; count: number };

/** List the folders of the shown `path`, or undefined for an absolute path, which lies outside the repository. */
const foldersOf = (path: string) => (/^([a-z]:)?\//i.test(path) ? undefined : path.split("/").slice(0, -1));

/** Find the first folder level where `paths` differ, and the areas there, at most one per colour. */
function findAreas(paths: string[]) {
  const all = paths.map(foldersOf).filter((dirs) => dirs !== undefined);
  const first = all[0] ?? [];
  let depth = 0;
  while (depth < first.length && all.every((dirs) => dirs[depth] === first[depth])) depth += 1;

  const areas = new Map<string, Area>();
  for (const dirs of all) {
    const name = dirs[depth];
    if (name === undefined) continue;
    const known = areas.get(name);
    const color = AREA_COLORS[areas.size];
    if (known !== undefined) known.count += 1;
    else if (color !== undefined) areas.set(name, { name, color, count: 1 });
  }

  return { depth, areas };
}

/** Compare reply texts with line endings and surrounding space ignored. */
const same = (text: string) => clean(text).trim();

export const register: Register = (on) => {
  // Each main-loop turn starts a new record and a snapshot. Edits a background subagent made between turns,
  // recorded under no turn, carry into this one.
  on("turn.start", async ($, e, next) => {
    const started = await next(e);
    if (e.agentId !== undefined) return started;

    await update($, turn, (prev) => ({ turnId: e.turnId, edits: prev?.turnId === "" ? prev.edits : [] }));
    pending = (async () => {
      const repo = await findRepo($);
      const tree = repo === undefined ? undefined : await snapshot($, repo);
      if (tree !== undefined) {
        await update($, turn, (prev) => (prev?.turnId === e.turnId ? { ...prev, startTree: tree } : prev));
      }
    })()
      .catch(() => undefined)
      .finally(() => {
        pending = undefined;
      });

    return started;
  });

  on("tool.call", async ($, e, next) => {
    if (pending !== undefined) await Promise.race([pending, $.clock.sleep(SNAPSHOT_WAIT_MS)]);
    const result = await next(e);
    if (!FILE_TOOLS.has(e.tool) || result.deny !== undefined || result.isError === true) return result;

    const record = toRecord(e.tool, result.result);
    if (record !== undefined) {
      await update($, turn, (prev) => {
        const edits = prev?.edits ?? [];
        // Only the path's first record keeps the original content.
        const kept = edits.some((one) => one.path === record.path) ? { ...record, original: null } : record;

        return { ...(prev ?? { turnId: "" }), edits: [...edits, kept] };
      });
    }

    return result;
  }).catch(($, e, next) => next(e)); // A failure of this hook's own still runs the call, or keeps its result.

  on("turn.complete", async ($, e, next) => {
    const done = await next(e);
    if (e.agentId !== undefined) return done;

    await pending;
    const open = await read($, turn);
    await update($, turn, () => null);
    const answer = same(e.answer);
    if (open === null || answer === "") return done;

    const files = await collect($, open);
    if (files.length > 0) {
      await update($, summaries, (list) => [...list, { turnId: open.turnId, answer, files }].slice(-MAX_SUMMARIES));
    }

    return done;
  });

  on("ui.render", { component: "AssistantMessage" }, async ($, e, next) => {
    const text = same(e.props.text);
    if (e.props.isSummary === true || text === "") return next(e);
    // The newest summary whose reply ends with this block is this block's turn.
    const summary = (await read($, summaries)).findLast((one) => one.answer === text || one.answer.endsWith(text));
    if (summary === undefined) return next(e);

    const { Box, Button, Code, Text } = $.ui.resolve(e);
    const open = new Set(await read($, expanded));
    const toggle = (key: string) => () =>
      update($, expanded, (keys) =>
        keys.includes(key) ? keys.filter((one) => one !== key) : [...keys, key].slice(-200),
      );
    // In VS Code a file opens in the editor's diff view; elsewhere, or where that fails, it expands inline.
    const pressFile = (key: string, file: FileChange) => async (press: UiPressArgument) => {
      if (press.surface === "vscode") {
        const failure = await openDiff($, file).catch((error: unknown) => String(error));
        if (failure === undefined) return;
        $.ui.toast(`turn-diffs: showing the diff inline, VS Code's diff view didn't open: ${failure}`);
      }
      await toggle(key)();
    };
    const { files } = summary;
    const { depth, areas } = findAreas(files.map((one) => one.path));
    const markerColor = (path: string) => areas.get(foldersOf(path)?.[depth] ?? "")?.color;
    const pathWidth = Math.max(...files.map((one) => one.path.length));
    const addedWidth = Math.max(...files.map((one) => String(one.added).length));
    const removedWidth = Math.max(...files.map((one) => String(one.removed).length));

    const rows = files.map((file) => {
      const key = `${summary.turnId}|${file.path}`;

      return (
        <Box flexDirection="column">
          <Box flexDirection="row" gap={2}>
            {areas.size > 0 ? <Text color={markerColor(file.path)}>{markerColor(file.path) ? "■" : " "}</Text> : null}
            <Box width={pathWidth} flexShrink={1}>
              <Button key={key} plain dimColor label={file.path} onPress={pressFile(key, file)} />
            </Box>
            {file.isBinary ? (
              <Text dimColor>binary</Text>
            ) : (
              <Text>
                <Text color={ADDED_COLOR}>{`+${String(file.added).padStart(addedWidth)}`}</Text>{" "}
                <Text color={REMOVED_COLOR}>{`−${String(file.removed).padStart(removedWidth)}`}</Text>
              </Text>
            )}
          </Box>
          {open.has(key) ? (
            <Box paddingLeft={2}>
              {file.hunks === "" ? (
                <Text dimColor>no diff to show</Text>
              ) : (
                <Code format="diff" source={file.hunks} path={file.path} />
              )}
            </Box>
          ) : null}
        </Box>
      );
    });

    const allKey = `${summary.turnId}|*`;
    const added = files.reduce((sum, one) => sum + one.added, 0);
    const removed = files.reduce((sum, one) => sum + one.removed, 0);
    const uncounted = files.length - [...areas.values()].reduce((sum, one) => sum + one.count, 0);
    const list =
      files.length <= MAX_LISTED ? (
        rows
      ) : (
        <Box flexDirection="column">
          <Box flexDirection="row" gap={2}>
            <Button key={allKey} plain dimColor label={`${files.length} files changed`} onPress={toggle(allKey)} />
            <Text>
              <Text color={ADDED_COLOR}>{`+${added}`}</Text> <Text color={REMOVED_COLOR}>{`−${removed}`}</Text>
            </Text>
            {[...areas.values()].map((one) => (
              <Text>
                <Text color={one.color}>{one.name}</Text> {String(one.count)}
              </Text>
            ))}
            {areas.size > 0 && uncounted > 0 ? <Text dimColor>{`other ${uncounted}`}</Text> : null}
          </Box>
          {open.has(allKey) ? <Box flexDirection="column">{rows}</Box> : null}
        </Box>
      );

    return (
      <Box flexDirection="column">
        {await next(e)}
        <Box flexDirection="column" marginTop={1} paddingLeft={2}>
          {list}
        </Box>
      </Box>
    );
  });
};
