import { atom, read, update } from "claude-code";
import type {
  EngineInterface,
  PromptOrigin,
  Register,
  SessionContextUsage,
  SessionRateLimit,
  Timer,
} from "claude-code";

import type { CacheTtl, Credits, Reading } from "../types";

/**
 * Keep-warm timing for each prompt cache lifetime: how long the cache lives after a request, how long before expiry a
 * ping goes out, the final stretch in which none does, and the most pings with no real turn between. Past maxPings,
 * rewriting the cache once is cheaper than pinging on.
 */
const CACHES: Record<CacheTtl, { ms: number; leadMs: number; marginMs: number; maxPings: number }> = {
  "1h": { ms: 60 * 60_000, leadMs: 8 * 60_000, marginMs: 60_000, maxPings: 20 },
  "5m": { ms: 5 * 60_000, leadMs: 90_000, marginMs: 30_000, maxPings: 12 },
};
const COLD_TOKENS = 20_000;
// After "Send anyway" the chat is not held again for this long, so the
// prompt it sends (or one another mod rewrites from it) goes through.
const OK_MS = 15 * 60 * 1000;
const STORE_KEY = "lastTurnEnd";
const RETRY_MS = 30_000;
// Names no effort and asks for haste, so the fork reads the cached chat on every model.
const PING_PROMPT = 'Keep-warm ping. You have no tools. Reply with just "ok" straight away, without thinking it over.';
const USAGE_URL = "https://api.anthropic.com/api/oauth/usage";
const CREDITS_GAP_MS = 60_000;
const CURRENCY_SYMBOLS: Record<string, string> = { GBP: "£", USD: "$", EUR: "€" };

const reading = atom({ plugin: "usage-meter", key: "reading" } as const, null);
const lastSent = atom({ plugin: "usage-meter", key: "lastSent" } as const, null);
const cacheTtl = atom({ plugin: "usage-meter", key: "cacheTtl" } as const, "1h");
const held = atom({ plugin: "usage-meter", key: "held" } as const, null);
const clockNow = atom({ plugin: "usage-meter", key: "now" } as const, 0);
const okUntil = atom({ plugin: "usage-meter", key: "okUntil" } as const, 0);
const credits = atom({ plugin: "usage-meter", key: "credits" } as const, null);
const keepWarm = atom({ plugin: "usage-meter", key: "keepWarm" } as const, { isOn: false, pings: 0, error: "" });

type LastRequest = { at: number; ttl: CacheTtl };

let ticker: Timer | undefined;
// When the main thread last sent a request, so a long turn is not pinged mid-way.
let lastStep = 0;
// No ping before this time: set while one is out and after a failure.
let nextTryAt = 0;
// No usage-credits request before this time.
let nextCreditsAt = 0;

function toReading(context: SessionContextUsage, limits: readonly SessionRateLimit[]): Reading {
  return {
    tokens: context.tokens,
    window: context.window,
    percent: context.percent,
    limits: limits.map((one) => ({ kind: one.kind, percentUsed: one.percentUsed, resetsAt: one.resetsAt })),
  };
}

function isPersonsOwn(origin: PromptOrigin) {
  return origin.kind === "composer" || origin.kind === "bridge" || (origin.kind === "plugin" && origin.asUser === true);
}

function size(n: number) {
  if (n < 1000) return String(n);
  if (n < 1_000_000) return `${Math.round(n / 1000)}K`;

  return `${(n / 1_000_000).toFixed(1)}M`;
}

function ago(ms: number) {
  const m = Math.max(1, Math.round(ms / 60_000));
  if (m < 60) return `${m}m`;

  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

// The time on this machine's own clock, as "15:10".
function localTime(iso: string) {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "";
  const local = new Date(ms);

  return `${String(local.getHours()).padStart(2, "0")}:${String(local.getMinutes()).padStart(2, "0")}`;
}

/** Read the usage credits from a usage response, or null when they are off, unspent or in an unknown shape. */
function toCredits(body: string): Credits | null {
  const extra = JSON.parse(body)?.extra_usage;
  if (extra?.is_enabled !== true || typeof extra.used_credits !== "number" || extra.used_credits <= 0) return null;
  if (typeof extra.currency !== "string" || typeof extra.decimal_places !== "number") return null;

  return {
    used: extra.used_credits,
    limit: typeof extra.monthly_limit === "number" ? extra.monthly_limit : undefined,
    currency: extra.currency,
    decimals: extra.decimal_places,
  };
}

/** Format an amount in minor units, such as pence, as "£0.76". */
function money(minor: number, currency: string, decimals: number) {
  const amount = (minor / 10 ** decimals).toFixed(decimals);
  const symbol = CURRENCY_SYMBOLS[currency];

  return symbol ? `${symbol}${amount}` : `${amount} ${currency}`;
}

function creditsText({ used, limit, currency, decimals }: Credits) {
  const spent = money(used, currency, decimals);
  if (limit === undefined) return spent;
  const isWhole = limit % 10 ** decimals === 0;

  return `${spent}/${money(isWhole ? limit / 10 ** decimals : limit, currency, isWhole ? 0 : decimals)}`;
}

function tone(percent: number) {
  if (percent >= 95) return "error";
  if (percent >= 80) return "warning";

  return undefined;
}

async function stamp($: EngineInterface) {
  const now = await $.clock.now();
  await update($, clockNow, () => now);
  await maybePing($, now);
}

/** Fetch the account's usage credits, at most once per CREDITS_GAP_MS, and clear them when the request fails. */
async function refreshCredits($: EngineInterface) {
  try {
    const now = await $.clock.now();
    if (now < nextCreditsAt) return;
    nextCreditsAt = now + CREDITS_GAP_MS;
    const auth = await $.session.authorize();
    const response =
      auth?.kind === "bearer" ? await $.http.fetch(USAGE_URL, { auth: auth.handle, timeoutMs: 10_000 }) : undefined;
    const latest = response?.ok ? toCredits(response.text) : null;
    await update($, credits, () => latest);
  } catch {
    await update($, credits, () => null);
  }
}

async function stopKeepWarm($: EngineInterface, why: string) {
  await update($, keepWarm, () => ({ isOn: false, pings: 0, error: why }));
  $.ui.toast(`Keep-warm stopped: ${why}.`);
}

/** Fork the chat's last request with a one-line prompt when keep-warm is on and the cache is about to expire. */
async function maybePing($: EngineInterface, now: number) {
  const warm = await read($, keepWarm);
  const last = await read($, lastSent);
  const cache = CACHES[await read($, cacheTtl)];
  if (!warm.isOn || last === null || now < nextTryAt) return;
  const idle = now - Math.max(last, lastStep);
  if (idle < cache.ms - cache.leadMs || idle >= cache.ms - cache.marginMs) return;
  if (warm.pings >= cache.maxPings) return stopKeepWarm($, `${cache.maxPings} pings with no reply from you`);

  nextTryAt = now + cache.leadMs;
  const r = await $.model.fork({ prompt: PING_PROMPT });
  if (!r.isAnswered && r.reason === "nothing-to-fork") return stopKeepWarm($, "nothing to ping until the next reply");
  if (!r.isAnswered && (r.reason === "api-error" || r.reason === "aborted")) {
    const status = r.reason === "api-error" ? (r.status ?? 0) : 0;
    // A 4xx other than 429 is refused the same way every time.
    if (status >= 400 && status < 500 && status !== 429) return stopKeepWarm($, `ping failed, HTTP ${status}`);
    nextTryAt = now + RETRY_MS;
    return;
  }
  if (r.usage.cache_read_input_tokens < r.usage.cache_creation_input_tokens) {
    return stopKeepWarm($, "the cache was already cold");
  }
  await update($, keepWarm, (w) => ({ ...w, pings: w.pings + 1 }));
  await remember($, now);
}

/** Read each chat's last request from the store, taking a bare number, as older versions stored, as a 1h cache. */
async function readStored($: EngineInterface): Promise<Record<string, LastRequest>> {
  const stored = ((await $.store.get(STORE_KEY)) ?? {}) as Record<string, number | LastRequest>;

  return Object.fromEntries(
    Object.entries(stored).map(([id, one]) => [id, typeof one === "number" ? { at: one, ttl: "1h" } : one]),
  );
}

/** Record when the chat's last request was sent, in the session and, with the cache lifetime, across sessions. */
async function remember($: EngineInterface, at: number) {
  await update($, lastSent, () => at);
  const id = await $.session.id();
  const ttl = await read($, cacheTtl);
  const kept = Object.entries({ ...(await readStored($)), [id]: { at, ttl } })
    .sort((a, b) => b[1].at - a[1].at)
    .slice(0, 40);
  await $.store.set(STORE_KEY, Object.fromEntries(kept));
}

/** Switch to the cache lifetime the engine reports, keeping the current one when it reports none. */
async function noteTtl($: EngineInterface, ttl: CacheTtl | undefined) {
  if (ttl === undefined || ttl === (await read($, cacheTtl))) return;
  await update($, cacheTtl, () => ttl);
  const last = await read($, lastSent);
  if (last !== null) await remember($, last);
}

/**
 * Drop everything held about the current chat and turn keep-warm off, leaving the account's limits and the stored times
 * of past chats.
 */
async function forgetChat($: EngineInterface) {
  lastStep = 0;
  nextTryAt = 0;
  await update($, keepWarm, () => ({ isOn: false, pings: 0, error: "" }));
  await update($, lastSent, () => null);
  await update($, held, () => null);
  await update($, reading, (r) => r && { window: r.window, limits: r.limits });
  await update($, okUntil, () => 0);
}

async function sendAnyway($: EngineInterface) {
  const message = await read($, held);
  if (!message) return;
  const now = await $.clock.now();
  await update($, okUntil, () => now + OK_MS);
  await update($, held, () => null);
  await $.prompt.submit({ text: message.text, asUser: true });
}

async function startFresh($: EngineInterface) {
  const message = await read($, held);
  if (!message) return;
  await update($, held, () => null);
  await $.prompt.fill({ text: message.text });
  const commands = await $.command.list();
  if (commands.some((one) => one.name === "handoff")) {
    await $.command.run({ command: "handoff" });
  } else {
    $.ui.toast("Your message is back in the prompt box. Start a new chat and paste it there.");
  }
}

async function cancel($: EngineInterface) {
  const message = await read($, held);
  await update($, held, () => null);
  if (message) await $.prompt.fill({ text: message.text });
}

export const register: Register = (on) => {
  on("session.start", async ($, e, next) => {
    const started = await next(e);
    await $.command.register({
      name: "keepwarm",
      description: "Keep this chat's prompt cache warm while you are away: on, off, or toggle",
      argumentHint: "[on|off]",
      immediate: true,
    });
    const usage = await $.session.usage();
    await update($, reading, () => toReading(usage.context, usage.rateLimits));

    // A resumed chat: its last request's time and cache lifetime are kept across sessions.
    if ((await read($, lastSent)) === null) {
      const stored = (await readStored($))[await $.session.id()];
      if (stored !== undefined) {
        await update($, lastSent, () => stored.at);
        await update($, cacheTtl, () => stored.ttl);
      }
    }
    await noteTtl($, usage.promptCache?.ttl);

    ticker?.cancel();
    ticker = $.clock.every(30_000, () => void stamp($));
    await stamp($);
    nextCreditsAt = 0;
    void refreshCredits($);

    return started;
  });

  on("session.end", async ($, e, next) => {
    // Forget the old chat here, because /clear carries on in this process without a session.start.
    if (e.reason === "clear") await forgetChat($);

    return next(e);
  });

  on("session.measure", async ($, e, next) => {
    await update($, reading, () => toReading(e.context, e.rateLimits));
    await noteTtl($, e.promptCache?.ttl);

    return next(e);
  });

  on("turn.complete", async ($, e, next) => {
    if (e.agentId === undefined) {
      // The cache lifetime runs from when a request is sent, not from the end of its reply.
      const sent = Math.max(lastStep, (await read($, lastSent)) ?? 0);
      await remember($, sent || (await $.clock.now()));
      await update($, keepWarm, (w) => ({ ...w, pings: 0, error: "" }));
      await stamp($);
      void refreshCredits($);
    }

    return next(e);
  });

  on("turn.step", async function* ($, e, next) {
    if (e.agentId === undefined) lastStep = await $.clock.now();

    return yield* next(e);
  });

  on("command.run", { command: "keepwarm" }, async ($, e) => {
    const arg = e.args.trim().toLowerCase();
    const was = await read($, keepWarm);
    const isOn = arg === "on" ? true : arg === "off" ? false : arg === "" ? !was.isOn : undefined;
    if (isOn === undefined) return { text: "Usage: /keepwarm [on|off]" };
    nextTryAt = 0;
    await update($, keepWarm, () => ({ isOn, pings: 0, error: "" }));
    const ttl = await read($, cacheTtl);
    const { leadMs, maxPings } = CACHES[ttl];

    return {
      text: isOn
        ? `Keep-warm on (${ttl} cache): ${leadMs / 60_000} min before the cache would expire it re-reads the chat from cache, up to ${maxPings} times in a row.`
        : "Keep-warm off.",
    };
  });

  on("prompt.submit", async ($, e, next) => {
    const skips =
      !isPersonsOwn(e.origin) ||
      e.isMeta === true ||
      e.command !== undefined ||
      e.turnId !== undefined ||
      /^\s*go:/i.test(e.text);
    if (skips) return next(e);

    const now = await $.clock.now();
    const last = await read($, lastSent);
    const cacheMs = CACHES[await read($, cacheTtl)].ms;
    if (last === null || now < (await read($, okUntil)) || now - last <= cacheMs) return next(e);

    const known = (await read($, reading))?.tokens;
    const tokens = known ?? (await $.session.usage({ breakdown: "summary" })).context.breakdown?.totalTokens ?? 0;
    if (tokens < COLD_TOKENS) return next(e);

    // Images can't be held and sent again, so those go through with a note.
    if (e.attachments !== undefined && e.attachments.length > 0) {
      $.ui.toast(`This chat went cold, so this message rereads about ${size(tokens)} tokens.`);

      return next(e);
    }

    await update($, held, () => ({ text: e.text, idleMs: now - last, tokens }));

    return { drop: "Usage Meter: this chat went cold. Check the card above." };
  }).catch(($, e, next) => next(e));

  on("ui.render", { component: "AbovePrompt" }, async ($, e, next) => {
    const beneath = await next(e);
    if (e.props.hasSurvey) return beneath;

    const now = await read($, clockNow);
    const last = await read($, lastSent);
    const ttl = await read($, cacheTtl);
    const cache = CACHES[ttl];
    const meter = await read($, reading);
    const message = await read($, held);
    const warm = await read($, keepWarm);
    const spend = await read($, credits);
    if (meter === null && message === null) return beneath;

    const { Box, Button, Text } = $.ui.resolve(e);
    const parts = [];

    if (meter !== null && meter.tokens !== undefined) {
      const percent = meter.percent ?? Math.round((meter.tokens / meter.window) * 100);
      parts.push(<Text color={tone(percent)}>Chat {percent}%</Text>);
      parts.push(
        <Text>
          {size(meter.tokens)}/{size(meter.window)}
        </Text>,
      );
    }
    for (const limit of meter?.limits ?? []) {
      const percent = Math.round(limit.percentUsed);
      if (limit.kind === "five_hour") {
        const resets = limit.resetsAt ? localTime(limit.resetsAt) : "";
        parts.push(
          <Text color={tone(percent)}>
            5hr {percent}%{resets ? `, resets ${resets}` : ""}
          </Text>,
        );
      } else if (limit.kind === "seven_day") {
        parts.push(<Text color={tone(percent)}>week {percent}%</Text>);
      } else {
        parts.push(
          <Text color={tone(percent)}>
            {limit.kind.replace(/_/g, " ")} {percent}%
          </Text>,
        );
      }
    }
    const isLimitReached = meter?.limits.some(
      (limit) => (limit.kind === "five_hour" || limit.kind === "seven_day") && Math.round(limit.percentUsed) >= 100,
    );
    if (spend !== null && isLimitReached) {
      const percent = spend.limit ? (spend.used / spend.limit) * 100 : 0;
      parts.push(<Text color={tone(percent)}>{creditsText(spend)}</Text>);
    }
    if (e.props.isWorking) {
      parts.push(<Text>warm</Text>);
    } else if (last !== null) {
      const idle = now - last;
      const isBig = (meter?.tokens ?? 0) >= COLD_TOKENS;
      parts.push(
        idle <= cache.ms ? (
          <Text>
            warm {Math.max(1, Math.ceil((cache.ms - idle) / 60_000))}m left
            {ttl === "5m" ? " (5m cache)" : ""}
            {warm.isOn ? `, ping ${localTime(new Date(last + cache.ms - cache.leadMs).toISOString())}` : ""}
            {warm.isOn && warm.pings > 0 ? ` (${warm.pings})` : ""}
          </Text>
        ) : (
          <Text color={isBig ? "warning" : undefined}>cold</Text>
        ),
      );
    }
    if (warm.error) parts.push(<Text color="warning">keep-warm stopped: {warm.error}</Text>);

    return (
      <Box flexDirection="column">
        {beneath}
        {message !== null && (
          <Box flexDirection="column" borderStyle="round" borderColor="warning" paddingX={1}>
            <Text>
              This chat went cold {ago(message.idleMs - cache.ms)} ago. Sending makes Claude reread about{" "}
              {size(message.tokens)} tokens.
            </Text>
            <Box flexDirection="row" gap={1}>
              <Button key="send-anyway" label="Send anyway" variant="primary" onPress={() => void sendAnyway($)} />
              <Button key="start-fresh" label="Start fresh" onPress={() => void startFresh($)} />
              <Button key="cancel" label="Cancel" onPress={() => void cancel($)} />
            </Box>
          </Box>
        )}
        {parts.length > 0 && (
          <Text dimColor wrap="truncate-end">
            {parts.flatMap((part, i) => (i === 0 ? [part] : [" · ", part]))}
          </Text>
        )}
      </Box>
    );
  });
};
