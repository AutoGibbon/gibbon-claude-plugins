/** One Edit, Write or NotebookEdit call that changed a file, as `tool.call` saw it. */
export type EditRecord = {
  /** Absolute path, with `/`. */
  path: string;
  /** Unified-diff hunks from the tool's `structuredPatch`; empty for a NotebookEdit. */
  hunks: string;
  added: number;
  removed: number;
  /** The file's content before the call, kept on the turn's first record of a path; null where unknown or too large. */
  original?: string | null;
};

/** Where a file's content at turn start comes from: a blob of the start snapshot, or the text kept from a tool call. */
export type Before = { tree: string; rel: string } | { text: string };

/** The main loop's turn in progress. */
export type OpenTurn = {
  turnId: string;
  /** The `git write-tree` id of the repository at turn start; absent outside git or when the snapshot failed. */
  startTree?: string;
  edits: EditRecord[];
};

/** One changed file of a finished turn, as the summary lists it. */
export type FileChange = {
  /** Path as shown: relative to the repository root, or to the working directory without a snapshot; else absolute. */
  path: string;
  added: number;
  removed: number;
  isBinary: boolean;
  /** Unified-diff hunks; empty where there are none to show. */
  hunks: string;
  /** Absolute path, with `/`. */
  abs: string;
  /** The file's content at turn start, for an editor diff; null where unknown. */
  before: Before | null;
};

/** A finished turn that changed files, matched to its reply by the reply's final text. */
export type TurnSummary = { turnId: string; answer: string; files: FileChange[] };

declare module "claude-code" {
  interface PluginState {
    "turn-diffs": { turn: OpenTurn | null; summaries: TurnSummary[]; expanded: string[] };
  }
}
