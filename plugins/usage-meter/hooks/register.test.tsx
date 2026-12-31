import { expect, mock, test } from "claude-code/testing";

const START = 1_000_000_000;
const MIN = 60_000;

const BAND = {
  plugin: "usage-meter",
  component: "AbovePrompt",
  requestId: "usage-meter",
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 8,
    bodyColumns: 120,
    scroll: { offset: 0, bodyRows: 7 },
    view: {},
  },
} as const;

const USAGE = { context: { tokens: 50_000, window: 200_000, percent: 25 }, rateLimits: [] };

function setUp(on: Parameters<Parameters<typeof test>[1]>[1], fork: () => unknown, limits: Record<string, number> = {}) {
  const clock = mock.clock(on, { now: START });
  mock.store(on, { lastTurnEnd: { s1: START } });
  const forks: string[] = [];
  on("session.id", () => ({ value: "s1" }));
  const rateLimits = Object.entries(limits).map(([kind, percentUsed]) => ({ kind, percentUsed }));
  on("session.usage", () => ({ value: { ...USAGE, rateLimits } }));
  on("command.register", () => ({ value: { command: "keepwarm" } }));
  on("session.start", (_, e) => ({ cwd: e.cwd }));
  on("ui.toast", () => ({ value: undefined }));
  on("model.fork", (_, e) => {
    forks.push(e.prompt);
    return { value: fork() };
  });
  return { clock, forks };
}

const HIT = {
  isAnswered: true,
  text: "ok",
  usage: { input_tokens: 10, output_tokens: 1, cache_read_input_tokens: 50_000, cache_creation_input_tokens: 0 },
};

test("keep-warm pings once in the window before expiry and the band shows the next ping", async ($, on) => {
  const { clock, forks } = setUp(on, () => HIT);
  await $.session.start({ cwd: "/", surface: "terminal", isInteractive: true });
  await $.command.run({ command: "keepwarm", args: "on" });

  await clock.advance(51 * MIN);
  expect(forks.length).toBe(0);
  await clock.advance(1.5 * MIN);
  expect(forks.length).toBe(1);
  await clock.advance(2 * MIN);
  expect(forks.length).toBe(1);

  for (const surface of ["terminal", "desktop"] as const) {
    const ui = await $.ui.mount({ ...BAND, surface });
    expect((await ui.find({ type: "Text", text: /warm \d+m left, ping .*\(1\)/ }))?.text).toMatch(/warm 5\dm left/);
    await ui.unmount();
  }
});

test("keep-warm off never pings", async ($, on) => {
  const { clock, forks } = setUp(on, () => HIT);
  await $.session.start({ cwd: "/", surface: "terminal", isInteractive: true });

  await clock.advance(55 * MIN);
  expect(forks.length).toBe(0);
});

test("a ping that finds the cache cold stops keep-warm and says so", async ($, on) => {
  const cold = { ...HIT, usage: { ...HIT.usage, cache_read_input_tokens: 0, cache_creation_input_tokens: 50_000 } };
  const { clock, forks } = setUp(on, () => cold);
  await $.session.start({ cwd: "/", surface: "terminal", isInteractive: true });
  await $.command.run({ command: "keepwarm", args: "on" });

  await clock.advance(53 * MIN);
  await clock.advance(60 * MIN);
  expect(forks.length).toBe(1);

  const ui = await $.ui.mount({ ...BAND, surface: "terminal" });
  expect((await ui.find({ type: "Text", text: /keep-warm stopped/ }))?.text).toMatch(/keep-warm stopped: the cache was already cold$/);
  await ui.unmount();
});

for (const isCleared of [false, true]) {
  test(`a message after the cache expires is ${isCleared ? "sent after /clear" : "held without /clear"}`, async ($, on) => {
    const { clock, forks } = setUp(on, () => HIT, { five_hour: 40, seven_day: 60 });
    on("session.end", (_, e) => ({ sessionId: e.sessionId }));
    const sent: string[] = [];
    on("prompt.submit", (_, e) => {
      sent.push(e.text);
      return { text: e.text };
    });
    await $.session.start({ cwd: "/", surface: "terminal", isInteractive: true });
    if (isCleared) {
      await $.command.run({ command: "keepwarm", args: "on" });
      await $.session.end({ reason: "clear", sessionId: "s1", resume: { id: "s1" } });
    }

    await clock.advance(53 * MIN);
    await clock.advance(60 * MIN);
    expect(forks.length).toBe(0);
    const ui = await $.ui.mount({ ...BAND, surface: "terminal" });
    expect((await ui.find({ type: "Text", text: /warm|cold|ping/ })) === undefined).toBe(isCleared);
    expect((await ui.find({ type: "Text", text: /^Chat/ })) === undefined).toBe(isCleared);
    expect(await ui.find({ type: "Text", text: /^5hr 40%/ })).toBeDefined();
    expect(await ui.find({ type: "Text", text: /^week 60%/ })).toBeDefined();
    await ui.unmount();

    await $.prompt.submit({ text: "hello", origin: { kind: "composer" } });
    expect(sent.length).toBe(isCleared ? 1 : 0);
  });
}

async function reportTtl($: Parameters<Parameters<typeof test>[1]>[0], ttl: "5m" | "1h") {
  await $.session.measure({ ...USAGE, promptCache: { ttl }, changed: ["promptCache"] });
}

test("a switch to a 5m cache pings before the 5 minutes are up and the band says so", async ($, on) => {
  const { clock, forks } = setUp(on, () => HIT);
  on("session.measure", (_, e) => ({ changed: e.changed }));
  await $.session.start({ cwd: "/", surface: "terminal", isInteractive: true });
  await $.command.run({ command: "keepwarm", args: "on" });
  await reportTtl($, "5m");

  await clock.advance(3 * MIN);
  expect(forks.length).toBe(0);
  await clock.advance(1 * MIN);
  expect(forks.length).toBe(1);

  const ui = await $.ui.mount({ ...BAND, surface: "terminal" });
  expect(await ui.find({ type: "Text", text: /^warm 5m left \(5m cache\), ping .*\(1\)$/ })).toBeDefined();
  await ui.unmount();
});

test("keep-warm on a 5m cache stops after 12 pings", async ($, on) => {
  const { clock, forks } = setUp(on, () => HIT);
  on("session.measure", (_, e) => ({ changed: e.changed }));
  await $.session.start({ cwd: "/", surface: "terminal", isInteractive: true });
  await $.command.run({ command: "keepwarm", args: "on" });
  await reportTtl($, "5m");

  for (let i = 0; i < 120; i++) await clock.advance(MIN / 2);
  expect(forks.length).toBe(12);
});

test("a 5m chat reads cold after 5 minutes", async ($, on) => {
  const { clock } = setUp(on, () => HIT);
  on("session.measure", (_, e) => ({ changed: e.changed }));
  await $.session.start({ cwd: "/", surface: "terminal", isInteractive: true });
  await reportTtl($, "5m");
  await clock.advance(6 * MIN);

  const ui = await $.ui.mount({ ...BAND, surface: "terminal" });
  expect(await ui.find({ type: "Text", text: /^cold$/ })).toBeDefined();
  await ui.unmount();
});

const SPENT = {
  is_enabled: true,
  monthly_limit: 1500,
  used_credits: 76,
  currency: "GBP",
  decimal_places: 2,
};

const WEEK_FULL = { five_hour: 20, seven_day: 100 };

for (const [name, limits, status, extra, shown] of [
  ["spent credits show against the monthly limit", WEEK_FULL, 200, SPENT, "£0.76/£15"],
  ["spent credits show alone without a limit", WEEK_FULL, 200, { ...SPENT, monthly_limit: null }, "£0.76"],
  ["spent credits show when only the 5-hour limit is full", { five_hour: 100, seven_day: 20 }, 200, SPENT, "£0.76/£15"],
  ["spent credits are hidden below 100% of both limits", { five_hour: 99, seven_day: 99 }, 200, SPENT, undefined],
  ["spent credits are hidden without any limits", {}, 200, SPENT, undefined],
  ["unspent credits are hidden", WEEK_FULL, 200, { ...SPENT, used_credits: 0 }, undefined],
  ["disabled credits are hidden", WEEK_FULL, 200, { ...SPENT, is_enabled: false }, undefined],
  ["a failed request hides credits", WEEK_FULL, 500, SPENT, undefined],
] as const) {
  test(name, async ($, on) => {
    const { clock } = setUp(on, () => HIT, limits);
    on("session.authorize", () => ({ value: { handle: "h", kind: "bearer" } }));
    on("http.fetch", () => ({
      value: { status, ok: status === 200, headers: {}, text: JSON.stringify({ extra_usage: extra }) },
    }));
    await $.session.start({ cwd: "/", surface: "terminal", isInteractive: true });
    await clock.advance(1000);

    const ui = await $.ui.mount({ ...BAND, surface: "terminal" });
    expect(await ui.find({ type: "Text", text: /^Chat 25%$/ })).toBeDefined();
    expect((await ui.find({ type: "Text", text: /^£/ }))?.text).toBe(shown);
    await ui.unmount();
  });
}
