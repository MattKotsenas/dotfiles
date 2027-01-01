import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { describe, test } from "node:test";
import { usageSince } from "../agent/extensions/shared/usage.ts";
import { answer, fixture, invoke } from "./delegation/fixture.mjs";
import { sdk } from "./delegation/sdk.mjs";
import { network, usage } from "./delegation/usage-provider.mjs";

const providerModule = fileURLToPath(new URL("./delegation/usage-provider.mjs", import.meta.url));
const setup = (t) => fixture(t, { providerModule });
const text = (message) =>
  message.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n");
const outer = (parent) =>
  parent.messages.findLast((message) => message.role === "toolResult" && message.toolName === "codemode");
const call = (args) => `await tools.delegate(${JSON.stringify(args)})`;
const start = { prompt: "Remember violet", tools: [] };

function charged(parent, units) {
  assert.deepEqual(outer(parent).usage, usage(units), "outer codemode must carry the complete native delegate usage");
}

function stats(parent, units, lateUsage) {
  // Read actual parent assistant messages so their model costs cannot masquerade as delegate usage.
  const assistants = parent.messages.filter((message) => message.role === "assistant");
  assert(assistants.length > 0);
  const expected = usage(units);
  for (const message of assistants) {
    if (message.stopReason === "toolUse" || message.stopReason === "stop") {
      assert.deepEqual(message.usage, usage(message.stopReason === "toolUse" ? 1 : 2));
    } else {
      assert(["aborted", "error"].includes(message.stopReason), "SDK may synthesize an unbilled response after abort");
      for (const key of ["input", "output", "cacheRead", "cacheWrite", "totalTokens"])
        assert.equal(message.usage[key], 0);
      for (const value of Object.values(message.usage.cost)) assert.equal(value, 0);
    }
    for (const key of ["input", "output", "cacheRead", "cacheWrite", "totalTokens"])
      expected[key] += message.usage[key];
    for (const key of Object.keys(expected.cost)) expected.cost[key] += message.usage.cost[key];
  }
  const actual = parent.getSessionStats();
  assert.deepEqual(
    actual.tokens,
    {
      input: expected.input,
      output: expected.output,
      cacheRead: expected.cacheRead,
      cacheWrite: expected.cacheWrite,
      total: expected.totalTokens,
    },
    "session token stats must include delegated work exactly once",
  );
  assert.equal(actual.cost, expected.cost.total, "session cost must include delegated work exactly once");
  const standalone = parent.sessionManager.getEntries().filter((entry) => entry.type === "usage");
  assert.deepEqual(
    standalone.map((entry) => entry.usage),
    lateUsage ? [lateUsage] : [],
    "only usage Pi missed belongs in a separate ledger entry",
  );
}

async function script(parent, code) {
  const before = parent.messages.length;
  await parent.prompt(`ACCEPTANCE_CODE:${code}`);
  const result = parent.messages
    .slice(before)
    .find((message) => message.role === "toolResult" && message.toolName === "codemode");
  assert(result, "real codemode must produce a native result even on failure");
  return result;
}

async function rejected(parent, args, pattern) {
  const result = await script(parent, `${call(args)}; text("UNEXPECTED_SUCCESS");`);
  assert.equal(result.isError, true, text(result));
  assert.match(text(result), pattern);
  assert.doesNotMatch(text(result), /UNEXPECTED_SUCCESS/);
  return result;
}

describe("delegation incremental usage", { concurrency: false }, () => {
  test("new tool-using child includes both responses; two continuations charge only new work and retain history", {
    timeout: 20000,
  }, async (t) => {
    const { parent, fileContents } = await setup(t);
    assert.equal(parent.messages.length, 0);
    const read = await invoke(parent, { prompt: "Read note.txt", tools: ["read"] });
    assert.equal(answer(read), fileContents);
    assert.deepEqual(read.usage, usage(8), "codemode callers receive native usage in the structured result");
    charged(parent, 8);
    stats(parent, 8);
    const first = await invoke(parent, start);
    assert.equal(answer(first), "REMEMBERED");
    assert.deepEqual(first.usage, usage(7));
    charged(parent, 7);
    for (const [prompt, units] of [
      ["Recall", 11],
      ["Recall again", 13],
    ]) {
      const next = await invoke(parent, { handle: first.details.handle, prompt });
      assert.equal(answer(next), "Remember violet");
      assert.equal(next.details.handle, first.details.handle);
      assert.deepEqual(next.usage, usage(units));
      charged(parent, units);
    }
    stats(parent, 39);
  });

  test("the saved parent links concurrent delegates and a follow-up to their shares of the tool charges", {
    timeout: 20000,
  }, async (t) => {
    const { parent } = await fixture(t, { providerModule, persisted: true });
    const batch = await script(
      parent,
      `const [first, second] = await Promise.all([
        tools.delegate(${JSON.stringify(start)}),
        tools.delegate({ prompt: "Read note.txt", tools: ["read"] })
      ]);
      text([first.details.handle, second.details.handle]);`,
    );
    assert.equal(Boolean(batch.isError), false, text(batch));
    const handles = JSON.parse(text(batch).split("\nOutput:\n")[1]);
    assert.notEqual(handles[0], handles[1]);
    assert.equal(answer(await invoke(parent, { handle: handles[0], prompt: "Recall" })), "Remember violet");

    const file = await readFile(parent.sessionManager.getSessionFile(), "utf8");
    const entries = file.trimEnd().split("\n").map(JSON.parse);
    const checkpoints = entries.filter((entry) => entry.customType === "delegation.child.v1");
    const results = entries.flatMap((entry) => (entry.message?.toolName === "codemode" ? [entry.message] : []));

    for (const [result, expected] of [
      [
        results[0],
        [
          [handles[0], 7],
          [handles[1], 8],
        ],
      ],
      [results[1], [[handles[0], 11]]],
    ]) {
      const calls = result.nestedCalls.calls.filter((call) => call.name === "delegate");
      assert.equal(calls.length, expected.length);
      const callIds = new Set(calls.map((call) => call.id));
      let attributed = 0;
      for (const [handle, units] of expected) {
        const boundaries = checkpoints
          .map((entry) => entry.data)
          .filter((data) => data.handle === handle && callIds.has(data.toolCallId));
        assert.equal(boundaries.length, 2, "the saved Pi call ID must link to both invocation boundaries");
        const [begin, end] = boundaries;
        assert.equal(begin.status, "running");
        assert.equal(end.status, "completed");
        assert.equal(end.toolCallId, begin.toolCallId);
        callIds.delete(end.toolCallId);

        const ledger = sdk.SessionManager.open(end.sessionFile).getEntries();
        const throughResult = ledger.slice(0, end.reportedEntryCount);
        const delta = usageSince({ getEntries: () => throughResult }, begin.reportedEntryCount);
        assert.deepEqual(delta, usage(units));
        attributed += delta.cost.total;
      }
      assert.equal(callIds.size, 0, "every delegate call must match exactly one child invocation");
      assert.equal(attributed, result.usage.cost.total);
    }
    stats(parent, 26);
  });

  test("a failed result checkpoint write leaves no usage boundary to replay", { timeout: 20000 }, async (t) => {
    const { parent } = await setup(t);
    const manager = parent.sessionManager;
    const append = manager.appendCustomEntry.bind(manager);
    let rejectedWrite = false;
    manager.appendCustomEntry = (type, data) => {
      if (type === "delegation.child.v1" && data.status === "completed" && !rejectedWrite) {
        rejectedWrite = true;
        throw new Error("cannot save result checkpoint");
      }
      return append(type, data);
    };

    const result = await rejected(parent, start, /cannot save result checkpoint/);
    assert(rejectedWrite, "the result checkpoint write must fail to exercise this path");
    const call = result.nestedCalls.calls.find((call) => call.name === "delegate");
    assert.equal(call.status, "error");
    const linked = manager
      .getEntries()
      .filter((entry) => entry.customType === "delegation.child.v1" && entry.data.toolCallId === call.id);
    assert.equal(linked.length, 1, "the rejected write must not leave a replayable result");
    assert.equal(linked[0].data.status, "running");
  });

  for (const throws of [false, true]) {
    test(`one codemode script aggregates multiple children once${throws ? " even when the script throws" : ""}`, {
      timeout: 20000,
    }, async (t) => {
      const { parent } = await setup(t);
      assert.equal(parent.messages.length, 0);
      const result = await script(
        parent,
        `${call(start)}; ${call({ prompt: "Read note.txt", tools: ["read"] })}; ${throws ? 'throw new Error("AFTER_DELEGATES");' : 'text("BOTH_DONE");'}`,
      );
      assert.equal(Boolean(result.isError), throws, text(result));
      assert.match(text(result), throws ? /AFTER_DELEGATES/ : /BOTH_DONE/);
      charged(parent, 15);
      stats(parent, 15);
    });
  }

  for (const fails of [false, true]) {
    test(`a child counts its grandchild's usage once${fails ? " when the grandchild fails" : ""}`, {
      timeout: 20000,
    }, async (t) => {
      const { parent } = await setup(t);
      const innerResults = [];
      const record = (result) => innerResults.push(result);
      network.on("codemode-result", record);
      t.after(() => network.off("codemode-result", record));
      const grandchild = fails ? { prompt: "Fail after work", tools: ["read"] } : start;
      const result = await invoke(parent, {
        prompt: `ACCEPTANCE_CODE:const nested = ${call(grandchild)}; text(nested.content[0].text);`,
        tools: ["codemode", "delegate"],
      });
      assert.equal(innerResults.length, 2, "child and parent both execute codemode");
      assert.equal(Boolean(innerResults[0].isError), fails, text(innerResults[0]));
      const grandchildUnits = fails ? 36 : 7;
      assert.deepEqual(innerResults[0].usage, usage(grandchildUnits));
      assert.notEqual(innerResults[1].isError, true, text(innerResults[1]));
      assert.equal(answer(result), "PARENT_DONE");
      charged(parent, 3 + grandchildUnits); // Child's two model responses (1 + 2), plus the grandchild.
      stats(parent, 3 + grandchildUnits);
    });
  }

  test("partial provider error retains charges, rejects codemode, and permits an explicit follow-up", {
    timeout: 20000,
  }, async (t) => {
    const { parent } = await setup(t);
    const first = await invoke(parent, { ...start, tools: ["read"] });
    charged(parent, 7);
    await rejected(
      parent,
      { handle: first.details.handle, prompt: "Fail after work" },
      /Provider failed after billed work/,
    );
    charged(parent, 36);
    stats(parent, 43);
    assert.equal(answer(await invoke(parent, { handle: first.details.handle, prompt: "Recall" })), "Remember violet");
    charged(parent, 11);
    stats(parent, 54);
  });

  test("unknown handles, invalid follow-ups and unknown models do no work", { timeout: 20000 }, async (t) => {
    const { parent } = await setup(t);
    const first = await invoke(parent, start);
    for (const [args, pattern] of [
      [{ handle: "missing", prompt: "Recall" }, /Unknown delegation handle/],
      [{ handle: first.details.handle, prompt: "Recall", tools: [] }, /follow-up accepts only/],
      [{ prompt: "Remember violet", provider: "missing", model: "missing" }, /Unknown model/],
    ]) {
      await rejected(parent, args, pattern);
      assert(outer(parent).usage === undefined || outer(parent).usage.totalTokens === 0);
      stats(parent, 7);
    }
    assert.equal(answer(await invoke(parent, { handle: first.details.handle, prompt: "Recall" })), "Remember violet");
    charged(parent, 11);
    stats(parent, 18);
  });

  test("cancellation carries reported partial usage once and retains the conversation", {
    timeout: 20000,
  }, async (t) => {
    let releaseResult;
    t.after(() => releaseResult?.());
    const { parent } = await setup(t);
    const first = await invoke(parent, start);
    const waiting = new AbortController();
    t.after(() => waiting.abort());
    const pending = once(network, "pending", { signal: waiting.signal });
    const beforeSave = once(network, "before-unfinished-result", { signal: waiting.signal });
    const finished = Promise.withResolvers();
    t.after(
      parent.subscribe((event) => {
        if (
          event.type === "tool_execution_end" &&
          event.toolName === "delegate" &&
          event.result.details?.handle === first.details.handle
        ) {
          finished.resolve(event.result);
        }
      }),
    );
    const running = script(
      parent,
      `${call({ prompt: "Remember amber", tools: [] })}; ${call({ handle: first.details.handle, prompt: "Wait for network" })}; text("UNEXPECTED_SUCCESS");`,
    );
    const stage = await Promise.race([
      pending.then(([request]) => ({ request })),
      running.then((result) => ({ result })),
    ]);
    assert(stage.request, `provider gate must precede completion: ${stage.result && text(stage.result)}`);
    assert.deepEqual(stage.request.usage, usage(23), "the provider has reported billed partial work before abort");
    const cancelling = parent.abort();
    const [release] = await Promise.race([
      beforeSave,
      running.then(() => {
        throw new Error("Pi settled without reaching the result persistence gate");
      }),
    ]);
    releaseResult = release;
    try {
      assert.deepEqual((await finished.promise).usage, usage(23));
      assert.equal(parent.sessionManager.getEntries().filter((entry) => entry.type === "usage").length, 0);
    } finally {
      release();
    }
    await cancelling;
    const result = await running;
    assert.equal(result.isError, true, text(result));
    assert.deepEqual(result.usage, usage(7), "the other delegate was already counted on the outer result");
    stats(parent, 37, usage(23));
    assert.equal(answer(await invoke(parent, { handle: first.details.handle, prompt: "Recall" })), "Remember violet");
    charged(parent, 11);
    stats(parent, 48, usage(23));
  });

  test("a later unfinished call with a reused ID cannot charge an earlier delegate twice", {
    timeout: 20000,
  }, async (t) => {
    let release;
    t.after(() => release?.());
    const { parent } = await setup(t);
    const held = once(network, "before-delegate", { signal: t.signal });
    const codes = [`${call(start)};`, `${call({ prompt: "Hold before execution" })};`];
    const running = parent.prompt(`ACCEPTANCE_REPEAT_ID:${JSON.stringify(codes)}`);
    [release] = await Promise.race([
      held,
      running.then(() => {
        throw new Error("Pi settled without entering the second delegate");
      }),
    ]);

    await parent.abort();
    await running;
    const [completed, cancelled] = parent.messages.filter(
      (message) => message.role === "toolResult" && message.toolName === "codemode",
    );
    const [completedCall] = completed.nestedCalls.calls;
    const [cancelledCall] = cancelled.nestedCalls.calls;
    assert.equal(cancelledCall.id, completedCall.id, "Pi must reuse the nested ID across model turns");
    assert.equal(completedCall.status, "ok");
    assert.equal(cancelledCall.status, "unfinished");
    assert.deepEqual(completed.usage, usage(7));
    release();
    stats(parent, 7);
  });

  test("a late result after rewind cannot put a charge on another path", { timeout: 20000 }, async (t) => {
    let release;
    t.after(() => release?.());
    const { parent } = await fixture(t, { providerModule, persisted: true });
    const first = await invoke(parent, start);
    const earlier = parent.sessionManager.getLeafId();
    const pending = once(network, "pending", { signal: t.signal });
    const beforeResult = once(network, "before-delegate-result", { signal: t.signal });
    const finished = Promise.withResolvers();
    t.after(
      parent.subscribe((event) => {
        if (event.type === "tool_execution_end" && event.toolName === "delegate" && event.isError) {
          finished.resolve(event.result);
        }
      }),
    );
    const running = script(parent, `${call({ handle: first.details.handle, prompt: "Wait for network" })};`);
    await pending;
    await parent.abort();
    const cancelled = await running;
    assert.equal(cancelled.nestedCalls.calls.find((call) => call.name === "delegate").status, "unfinished");
    [release] = await beforeResult;

    // A follow-up waits for child cleanup, without releasing the suspended parent hook.
    assert.equal(answer(await invoke(parent, { handle: first.details.handle, prompt: "Recall" })), "Remember violet");
    assert.equal((await parent.navigateTree(earlier)).cancelled, false);
    assert(!parent.sessionManager.getBranch().some((entry) => entry.message === cancelled));
    release();
    assert.deepEqual((await finished.promise).usage, usage(23));
    assert.equal(parent.sessionManager.getEntries().filter((entry) => entry.type === "usage").length, 0);
  });
});
