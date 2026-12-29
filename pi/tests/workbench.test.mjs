import assert from "node:assert/strict";
import test from "node:test";
import { createEventBus } from "@earendil-works/pi-coding-agent";
import { TuiAltScreen } from "@earendil-works/pi-tui";
import { costPanel } from "../agent/extensions/cost/panel.ts";
import { contextDetails } from "../agent/extensions/footer/context.ts";
import { collectPanels, registerPanel } from "../agent/extensions/shared/workbench.ts";
import { workRows, workState } from "../agent/extensions/work/tasks.ts";
import workbench from "../agent/extensions/workbench/index.ts";

test("the host collects the current components in display order, without a required Work panel", () => {
  const pi = { events: createEventBus() };
  const session = { render: () => ["session"] };
  const cost = { render: () => ["cost"] };
  registerPanel(pi, 30, () => session);
  registerPanel(pi, 20, () => cost);

  assert.deepEqual(collectPanels(pi, {}, {}), [cost, session]);
  assert.deepEqual(collectPanels(pi, {}, {}), [cost, session]);
  assert.deepEqual(collectPanels({ events: createEventBus() }, {}, {}), []);
});

test("inline displays return when another layout takes over, and shutdown leaves that layout intact", async () => {
  const tui = new TuiAltScreen({ columns: 120, rows: 36 });
  tui.requestRender = () => {};
  const handlers = new Map();
  const pi = { events: createEventBus(), on: (name, handler) => handlers.set(name, handler) };
  const states = [];
  pi.events.on("workbench:visible", (value) => states.push(value));
  let widget;
  const ctx = {
    mode: "tui",
    ui: {
      setWidget: (_, create) => {
        widget = create?.(tui);
      },
    },
  };
  const content = { invalidate() {}, render: (width) => widget?.render(width) ?? [] };
  tui.setLayoutRoot(content);
  workbench(pi);
  registerPanel(pi, 1, () => ({ invalidate() {}, render: () => ["panel"] }));
  handlers.get("session_start")({}, ctx);
  tui.render(120);
  await Promise.resolve();
  assert.deepEqual(states, [true]);

  tui.setLayoutRoot({ invalidate() {}, render: (width) => ["replacement", ...content.render(width)] });
  tui.render(120);
  await Promise.resolve();
  assert.deepEqual(states, [true, false]);
  handlers.get("session_shutdown")({}, ctx);
  assert.deepEqual(tui.render(120), ["replacement"]);
});

test("sidebar shows cents for both charts and the amount since the mark", () => {
  const ctx = { ui: { theme: { fg: (_, text) => text } } };
  const panel = costPanel(ctx, { requestRender() {} }, () => ({
    total: 12.047,
    baseline: true,
    footerCost: 0.103,
    activities: [],
  }));

  assert.match(panel.render(40).join("\n"), /COST +\$12\.05\n.*SINCE MARK +\$0\.10\n/);
  panel.handleMouse({ type: "click", button: "left" });
  assert.match(panel.render(40).join("\n"), /CUMULATIVE +\$12\.05\n/);
});

const reply = (input, cacheRead, cacheWrite = 0) => ({
  type: "message",
  message: { role: "assistant", usage: { input, cacheRead, cacheWrite, output: 120 } },
});

test("cache percentages distinguish the latest reply from the token-weighted branch", () => {
  const rows = contextDetails(
    [reply(100, 800, 100), { type: "compaction" }, reply(80, 20), { type: "message", message: { role: "user" } }],
    "idle",
  );
  assert.match(rows.join("\n"), /Latest request +20.0%/);
  assert.match(rows.join("\n"), /Active branch +74.5%/);
  assert.match(rows.join("\n"), /Compactions +1/);
});

test("outcomes are not steps; completed prerequisites release dependants without deleting the edge", () => {
  const goal = { id: 1, status: "pending", metadata: { outcome: true } };
  const step = { id: 2, status: "pending" };
  const blocked = { id: 3, status: "pending", blockedBy: [2] };
  const dropped = { id: 4, status: "deleted" };
  const before = workState([step, goal, blocked, dropped]);
  const plain = (_, text) => text;
  assert.equal(before.rollup(plain), "∑ 3  ■ 0  × 1  ◧ 0");
  assert.equal(before.work.map(before.mark).join(""), "□⧗×");
  const running = workState([{ ...step, status: "in_progress" }, goal, blocked, dropped]);
  assert.equal(running.rollup(plain), "∑ 3  ■ 0  × 1  ◧ 1");
  assert.equal(running.work.map(running.mark).join(""), "◧⧗×");
  assert.deepEqual(before.goals, [goal]);

  const after = workState([{ ...step, status: "completed" }, goal, blocked, dropped]);
  assert.equal(after.rollup(plain), "∑ 3  ■ 1  × 1  ◧ 0");
  assert.equal(after.work.map(after.mark).join(""), "■□×");
  assert.equal(after.mark(goal), "◆");
});

test("oversized outcomes leave room for the active task and the other cards at minimum height", () => {
  const goals = Array.from({ length: 6 }, (_, id) => ({ id, status: "pending", metadata: { outcome: true } }));
  const current = { id: 7, status: "in_progress" };
  const { rows } = workRows(
    [...goals, current],
    (task) => (task === current ? ["trace retry"] : Array(35).fill("very long outcome")),
    30,
  );
  assert.deepEqual(rows.get(current), ["trace retry"]);
  assert.match(rows.get(goals[0]).at(-1), /…$/);
  assert.ok([...rows.values()].flat().length <= 15);
});

test("warming history stays separate from assistant usage and current policy", () => {
  const warm = {
    type: "usage",
    kind: "cache_warm",
    timestamp: "2026-02-01T01:02:03.000Z",
    usage: { cacheRead: 1000, cost: { total: 0.012 } },
  };
  const details = contextDetails([reply(50, 50), warm, { ...warm, kind: "other" }, warm], "off").join("\n");
  assert.match(details, /Warming mode +off/);
  assert.match(details, /Refreshes +2/);
  assert.match(details, /Warming cost +\$0\.0240/);
  assert.match(details, /Latest request +50\.0%/);
  assert.match(details, /Last refresh +Sun, 01 Feb 2026 01:02:03 GMT/);
});
test("enabled warming without recorded refreshes does not imply an active cache", () => {
  const details = contextDetails([], "idle").join("\n");
  assert.match(details, /Warming mode +idle/);
  assert.match(details, /Refreshes +0/);
  assert.doesNotMatch(details, /Last refresh/);
});
test("missing usage isn't a cache miss", () => {
  assert.match(contextDetails([reply(0, 0)], "off").join("\n"), /Latest request +—/);
  assert.match(contextDetails([reply(20, 0)], "off").join("\n"), /Latest request +0.0%/);
});
