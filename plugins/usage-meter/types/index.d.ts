export type Limit = { kind: string; percentUsed: number; resetsAt?: string };

export type Reading = { tokens?: number; window: number; percent?: number; limits: Limit[] };

/** Usage credits spent and the monthly limit, if any, in minor units of the currency (pence, cents). */
export type Credits = { used: number; limit?: number; currency: string; decimals: number };

/** How long the prompt cache keeps a chat after a request. */
export type CacheTtl = "5m" | "1h";

export type Held = { text: string; idleMs: number; tokens: number };

/** The /keepwarm switch: whether it is on, pings since the last real turn, and why it last stopped ('' = none). */
export type KeepWarm = { isOn: boolean; pings: number; error: string };

declare module "claude-code" {
  interface PluginState {
    "usage-meter": {
      reading: Reading | null;
      lastSent: number | null;
      cacheTtl: CacheTtl;
      held: Held | null;
      now: number;
      okUntil: number;
      keepWarm: KeepWarm;
      credits: Credits | null;
    };
  }
}
