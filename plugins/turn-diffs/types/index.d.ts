/** Who changed a file this turn: the main loop's file tools, a subagent's, or something else such as a shell command. */
export type Source = "main" | "agent" | "other";

/** One Edit, Write or NotebookEdit call that changed a file, as `tool.call` saw it. */
export type EditRecord = {
  /** Absolute path, with `/`. */
  path: string;
  source: Exclude<Source, "other">;
  /** Unified-diff hunks from the tool's `structuredPatch`; empty for a NotebookEdit. */
  hunks: string;
  added: number;
  removed: number;
};

/** The main loop's turn in progress. */
export type OpenTurn = {
  turnId: string;
  /** The `git write-tree` id of the working directory at turn start; absent outside git or when the snapshot failed. */
  startTree?: string;
  edits: EditRecord[];
};

/** One changed file of a finished turn, as the summary lists it. */
export type FileChange = {
  /** Path as shown: relative to the session's working directory where inside it, else absolute. */
  path: string;
  source: Source;
  added: number;
  removed: number;
  isBinary: boolean;
  /** Unified-diff hunks; empty where there are none to show. */
  hunks: string;
};

/** A finished turn that changed files, matched to its reply by the reply's final text. */
export type TurnSummary = { turnId: string; answer: string; files: FileChange[] };

declare module "claude-code" {
  interface PluginState {
    "turn-diffs": { turn: OpenTurn | null; summaries: TurnSummary[]; expanded: string[] };
  }
}
