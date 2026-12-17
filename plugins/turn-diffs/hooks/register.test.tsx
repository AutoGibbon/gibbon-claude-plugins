import { expect, test } from "claude-code/testing";
import type { TestBody } from "claude-code/testing";

const REPLY = (text: string, surface: "terminal" | "desktop" | "vscode" | "mobile") =>
  ({
    plugin: "turn-diffs",
    component: "AssistantMessage",
    requestId: "m1",
    surface,
    props: { text, isFirstOfReply: true },
  }) as const;

const EDIT = (filePath: string, lines: string[]) => ({
  result: {
    filePath,
    oldString: "a",
    newString: "b",
    originalFile: "a\n",
    structuredPatch: [{ oldStart: 1, oldLines: 1, newStart: 1, newLines: 1, lines }],
    userModified: false,
    replaceAll: false,
  },
});

/**
 * Stand in for the engine and a git repository at /repo whose turn changed `changed`, as `{ rel: [added, removed] }`,
 * with `code` exiting `codeExit`, the session in `cwd`, which git ignores unless it is /repo, and its scratchpad at
 * `scratchpadDir`, and git missing the start snapshot where `isPruned`; returns the commands run, the files written and
 * the paths copied to.
 */
function engine(
  on: Parameters<TestBody>[1],
  changed: Record<string, [number, number]>,
  codeExit = 0,
  cwd = "/repo",
  scratchpadDir: string | null = "/tmp/scratch",
  isPruned = false,
) {
  let trees = 0;
  const ran: string[][] = [];
  const written = new Map<string, string>();
  const copied: string[] = [];
  on("clock.now", () => ({ value: 7 }));
  on("fs.exists", () => ({ value: true }));
  on("fs.write", (_, e) => {
    written.set(e.path, e.text);

    return { value: undefined };
  });
  on("session.start", (_, e) => ({ cwd: e.cwd }));
  on("session.cwd", () => ({ value: cwd }));
  on("session.info", () => ({
    value: { transcriptPath: "/t/s1.jsonl", configRoot: "/home/.claude", ...(scratchpadDir && { scratchpadDir }) },
  }));
  on("env.get", (_, e) => ({ value: e.name === "TEMP" ? "C:\\Temp" : undefined }));
  on("clock.sleep", () => ({ value: undefined }));
  on("fs.copy", (_, e) => {
    copied.push(e.to);

    return { value: undefined };
  });
  on("fs.remove", () => ({ value: undefined }));
  on("turn.start", (_, e) => ({ turnId: e.turnId }));
  on("turn.complete", (_, e) => ({ text: e.answer }));
  on("ui.render", ($, e) => {
    const { Text } = $.ui.resolve(e);

    return <Text>reply</Text>;
  });
  on("process.run", (_, e) => {
    ran.push([...e.argv]);
    const args = e.argv.slice(3);
    const ok = (stdout: string) => ({
      value: { exitCode: 0, stdout, stderr: "", isStdoutTruncated: false, isStderrTruncated: false },
    });
    if (args[0] === "rev-parse") return ok("/repo\n/repo/.git/index\n");
    if (args[0] === "add" && args.includes(".") && cwd !== "/repo") return { value: { ...ok("").value, exitCode: 1 } };
    if (args[0] === "write-tree") return ok(`tree${(trees += 1)}\n`);
    if (args[0] === "diff" && args.includes("--numstat")) {
      return ok(
        Object.entries(changed)
          .map(([rel, [a, r]]) => `${a}\t${r}\t${rel}\0`)
          .join(""),
      );
    }
    if (args[0] === "diff") {
      return ok(
        Object.keys(changed)
          .map(
            (rel) => `diff --git a/${rel} b/${rel}\r\n--- a/${rel}\r\n+++ b/${rel}\r\n@@ -1 +1 @@\r\n-old\r\n+new\r\n`,
          )
          .join(""),
      );
    }
    if (args[0] === "cat-file" && args[1] === "-e") return { value: { ...ok("").value, exitCode: isPruned ? 128 : 0 } };
    if (args[0] === "check-ignore") return { value: { ...ok("").value, exitCode: 1 } };
    if (args[0] === "cat-file") return ok("old\n");
    if (e.argv[0] === "code") return { value: { ...ok("").value, exitCode: codeExit } };

    return ok("");
  });

  return { ran, written, copied };
}

test("a turn's file-tool, subagent and shell changes are listed under its reply, each expandable", async ($, on) => {
  engine(on, { "src/a.ts": [1, 1], "build.sh": [1, 1] });
  on("tool.call", (_, e) => {
    if (e.tool === "Edit") return EDIT(e.file_path, ["-old", "+new"]);

    return { result: {} };
  });

  await $.session.start({ cwd: "/repo", surface: "terminal", isInteractive: true });
  await $.turn.start({ text: "go", turnId: "t1" });
  await $.tool.call({ tool: "Edit", file_path: "/repo/src/a.ts", old_string: "old", new_string: "new" });
  await $.tool.call({ tool: "Edit", file_path: "/other/b.txt", old_string: "old", new_string: "new", agentId: "a1" });
  await $.tool.call({
    tool: "Edit",
    file_path: "/home/.claude/projects/x/memory/m.md",
    old_string: "o",
    new_string: "n",
  });
  await $.tool.call({ tool: "Bash", command: "./build.sh", description: "Build" });
  await $.turn.complete({ answer: "Done.\r\n", durationMs: 10, isAborted: false, turnId: "t1", reason: "answer" });

  for (const surface of ["terminal", "desktop", "vscode", "mobile"] as const) {
    const ui = await $.ui.mount(REPLY("Done.", surface));

    expect((await ui.find({ type: "Text", text: "reply" }))?.text).toBe("reply");
    const keys = (await ui.findAll({ type: "Button" })).map((one) => one.props.key);
    expect(keys).toEqual(["t1|src/a.ts", "t1|build.sh", "t1|/other/b.txt"]);
    expect(await ui.find({ type: "Code" })).toBeUndefined();

    // VS Code opens the editor's diff view instead, tested below.
    if (surface !== "vscode") {
      await ui.press({ key: "t1|src/a.ts" });
      const code = await ui.find({ type: "Code" });
      expect(code?.props.source).toBe("@@ -1 +1 @@\n-old\n+new");
      await ui.press({ key: "t1|src/a.ts" });
    }
    await ui.unmount();
  }

  const other = await $.ui.mount(REPLY("Something else.", "terminal"));
  expect(await other.findAll({ type: "Button" })).toHaveLength(0);
  await other.unmount();
});

test("more than five files collapse into one line that expands to the list", async ($, on) => {
  engine(on, Object.fromEntries(["a", "b", "c", "d", "e", "f"].map((name) => [`${name}.txt`, [1, 1]])));
  on("tool.call", () => ({ result: {} }));

  await $.session.start({ cwd: "/repo", surface: "vscode", isInteractive: true });
  await $.turn.start({ text: "go", turnId: "t2" });
  await $.tool.call({ tool: "Bash", command: "./gen.sh", description: "Generate" });
  await $.turn.complete({ answer: "Generated.", durationMs: 10, isAborted: false, turnId: "t2", reason: "answer" });

  const ui = await $.ui.mount(REPLY("Generated.", "vscode"));
  expect((await ui.findAll({ type: "Button" })).map((one) => one.props.key)).toEqual(["t2|*"]);
  await ui.press({ key: "t2|*" });
  expect(await ui.findAll({ type: "Button" })).toHaveLength(7);
  await ui.unmount();
});

test("in VS Code a file opens in the editor's diff view; in the terminal it expands inline", async ($, on) => {
  const { ran, written } = engine(on, { "src/a.ts": [1, 1] });
  on("tool.call", () => ({ result: {} }));
  on("ui.toast", () => ({ value: undefined }));

  await $.session.start({ cwd: "/repo", surface: "vscode", isInteractive: true });
  await $.turn.start({ text: "go", turnId: "t3" });
  await $.tool.call({ tool: "Bash", command: "./fix.sh", description: "Fix" });
  await $.turn.complete({ answer: "Fixed.", durationMs: 10, isAborted: false, turnId: "t3", reason: "answer" });

  const ui = await $.ui.mount(REPLY("Fixed.", "vscode"));
  await ui.press({ key: "t3|src/a.ts" });
  expect(ran.at(-1)).toEqual(["code", "-r", "--diff", "/tmp/scratch/turn-diffs/7/a.ts", "/repo/src/a.ts"]);
  expect(ran.some((argv) => argv.includes("tree1:src/a.ts"))).toBe(true);
  // The kit resolves the written path for the host, so only the content is compared.
  expect([...written.values()]).toEqual(["old\n"]);
  expect(await ui.find({ type: "Code" })).toBeUndefined();
  await ui.unmount();

  const terminal = await $.ui.mount(REPLY("Fixed.", "terminal"));
  await terminal.press({ key: "t3|src/a.ts" });
  expect(await terminal.find({ type: "Code" })).toBeDefined();
  await terminal.unmount();
});

test("a failed `code --diff` shows the diff inline", async ($, on) => {
  engine(on, { "src/a.ts": [1, 1] }, 1);
  on("tool.call", () => ({ result: {} }));
  on("ui.toast", () => ({ value: undefined }));

  await $.session.start({ cwd: "/repo", surface: "vscode", isInteractive: true });
  await $.turn.start({ text: "go", turnId: "t4" });
  await $.tool.call({ tool: "Bash", command: "./fix.sh", description: "Fix" });
  await $.turn.complete({ answer: "Fixed.", durationMs: 10, isAborted: false, turnId: "t4", reason: "answer" });

  const ui = await $.ui.mount(REPLY("Fixed.", "vscode"));
  await ui.press({ key: "t4|src/a.ts" });
  expect(await ui.find({ type: "Code" })).toBeDefined();
  await ui.unmount();
});

test("a shell change is listed when the working directory is one git ignores", async ($, on) => {
  engine(on, { "src/a.ts": [1, 1] }, 0, "/repo/scratch");
  on("tool.call", () => ({ result: {} }));

  await $.session.start({ cwd: "/repo/scratch", surface: "terminal", isInteractive: true });
  await $.turn.start({ text: "go", turnId: "t5" });
  await $.tool.call({ tool: "Bash", command: "./fix.sh", description: "Fix" });
  await $.turn.complete({ answer: "Fixed.", durationMs: 10, isAborted: false, turnId: "t5", reason: "answer" });

  const ui = await $.ui.mount(REPLY("Fixed.", "terminal"));
  expect((await ui.findAll({ type: "Button" })).map((one) => one.props.key)).toEqual(["t5|src/a.ts"]);
  await ui.unmount();
});

test("files are marked by the first folder where they differ, and the collapsed line counts each", async ($, on) => {
  const names = ["p/a/x/1.ts", "p/a/2.ts", "p/b/3.ts", "p/c/4.ts", "p/d/5.ts", "p/e/6.ts", "p/f/7.ts", "p/8.ts"];
  engine(on, Object.fromEntries(names.map((name) => [name, [1, 1]])));
  on("tool.call", () => ({ result: {} }));

  await $.session.start({ cwd: "/repo", surface: "terminal", isInteractive: true });
  await $.turn.start({ text: "go", turnId: "t6" });
  await $.tool.call({ tool: "Bash", command: "./gen.sh", description: "Generate" });
  await $.turn.complete({ answer: "Spread.", durationMs: 10, isAborted: false, turnId: "t6", reason: "answer" });

  for (const surface of ["terminal", "desktop", "vscode", "mobile"] as const) {
    const ui = await $.ui.mount(REPLY("Spread.", surface));
    const texts = async () => (await ui.findAll({ type: "Text" })).map((one) => one.text);
    expect(await texts()).toContain("a 2");
    // Areas past the fourth have no colour left, so they count as other, with the file above the areas.
    expect(await texts()).toContain("other 3");

    await ui.press({ key: "t6|*" });
    const markers = (await ui.findAll({ type: "Text" })).filter((one) => one.text === "■");
    expect(markers.map((one) => one.props.color)).toEqual(["blue", "blue", "yellow", "magenta", "cyan"]);
    await ui.press({ key: "t6|*" });
    await ui.unmount();
  }
});

test("without a scratchpad the snapshot index and turn-start file go in the OS temp folder", async ($, on) => {
  const { ran, copied } = engine(on, { "src/a.ts": [1, 1] }, 0, "/repo", null);
  on("tool.call", () => ({ result: {} }));

  await $.session.start({ cwd: "/repo", surface: "vscode", isInteractive: true });
  await $.turn.start({ text: "go", turnId: "t7" });
  await $.tool.call({ tool: "Bash", command: "./fix.sh", description: "Fix" });
  await $.turn.complete({ answer: "Fixed.", durationMs: 10, isAborted: false, turnId: "t7", reason: "answer" });

  const ui = await $.ui.mount(REPLY("Fixed.", "vscode"));
  await ui.press({ key: "t7|src/a.ts" });
  // The kit resolves the copied path for the host, so it is compared with `/` separators.
  expect(copied[0]?.replace(/\\/g, "/")).toBe("c:/Temp/turn-diffs/s1/snapshot.index");
  expect(ran.at(-1)).toEqual(["code", "-r", "--diff", "c:/Temp/turn-diffs/s1/7/a.ts", "/repo/src/a.ts"]);
  await ui.unmount();
});

test("a file whose turn-start snapshot git pruned shows its diff inline", async ($, on) => {
  const { ran } = engine(on, { "src/a.ts": [1, 1] }, 0, "/repo", "/tmp/scratch", true);
  on("tool.call", () => ({ result: {} }));
  on("ui.toast", () => ({ value: undefined }));

  await $.session.start({ cwd: "/repo", surface: "vscode", isInteractive: true });
  await $.turn.start({ text: "go", turnId: "t8" });
  await $.tool.call({ tool: "Bash", command: "./fix.sh", description: "Fix" });
  await $.turn.complete({ answer: "Fixed.", durationMs: 10, isAborted: false, turnId: "t8", reason: "answer" });

  const ui = await $.ui.mount(REPLY("Fixed.", "vscode"));
  await ui.press({ key: "t8|src/a.ts" });
  expect(ran.some((argv) => argv[0] === "code")).toBe(false);
  expect(await ui.find({ type: "Code" })).toBeDefined();
  await ui.unmount();
});
