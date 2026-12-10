import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { answer, fixture, invoke } from "./delegation/fixture.mjs";
import { modelId, providerId, quotaCode } from "./delegation/quota-provider.mjs";
import { sdk } from "./delegation/sdk.mjs";

const text = (message) =>
  message.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n");

test("delegate quota errors reach the parent without waiting and preserve the handle for an explicit retry", {
  timeout: 15000,
}, async (t) => {
  const { parent, authPath } = await fixture(t, {
    persisted: true,
    providerModule: fileURLToPath(new URL("./delegation/quota-provider.mjs", import.meta.url)),
  });
  const quotaAvailable = join(dirname(authPath), "quota-available");
  await assert.rejects(readFile(quotaAvailable), { code: "ENOENT" }, "precondition: provider quota is unavailable");
  const waiting = Promise.withResolvers();
  await parent.bindExtensions({
    mode: "tui",
    uiContext: {
      ...parent.extensionRunner.getUIContext(),
      notify: (message) => {
        if (message.includes("Waiting to retry automatically")) waiting.resolve("waiting");
      },
    },
  });
  assert.notEqual(
    parent.model.provider,
    providerId,
    "precondition: quota failure belongs to the child, not the parent",
  );
  const before = parent.messages.length;
  const operation = parent.prompt(
    `ACCEPTANCE_CODE:await tools.delegate(${JSON.stringify({ provider: providerId, model: modelId, prompt: "Review the change.", tools: [] })}); text("UNEXPECTED_SUCCESS");`,
  );
  assert.equal(
    await Promise.race([operation.then(() => "finished"), waiting.promise]),
    "finished",
    "quota must fail the call instead of hiding a wait in the child",
  );
  await operation;
  const result = parent.messages
    .slice(before)
    .find((message) => message.role === "toolResult" && message.toolName === "codemode");
  assert(result);
  assert.equal(result.isError, true);
  assert.match(text(result), new RegExp(quotaCode));
  assert.doesNotMatch(text(result), /UNEXPECTED_SUCCESS/);
  const record = parent.sessionManager
    .getEntries()
    .findLast((entry) => entry.type === "custom" && entry.customType === "delegation.child.v1").data;
  assert.equal(record.status, "failed");
  const child = sdk.SessionManager.open(record.sessionFile);
  assert.deepEqual(
    child.getEntries().find((entry) => entry.type === "custom" && entry.customType === "quota-mode").data,
    { mode: "print", hasUI: true },
  );
  assert.equal(
    child.getEntries().filter((entry) => entry.type === "custom" && entry.customType === "quota-request").length,
    1,
    "quota must not retry automatically",
  );
  // Quota recovery belongs to the provider, not to the child runtime's lifetime.
  await writeFile(quotaAvailable, "");
  assert.equal(
    answer(await invoke(parent, { handle: record.handle, prompt: "Retry the review." })),
    "REVIEW_COMPLETED",
  );
});
