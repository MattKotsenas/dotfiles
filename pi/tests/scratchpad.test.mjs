import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { fixture, runCode } from "./delegation/fixture.mjs";
import { sdk } from "./delegation/sdk.mjs";

test("codemode edits items that follow the branch across compaction and disk reopen", { timeout: 60000 }, async (t) => {
  const { parent } = await fixture(t, {
    entry: fileURLToPath(new URL("../agent/extensions/scratchpad.ts", import.meta.url)),
    persisted: true,
    tools: ["codemode", "scratchpad"],
  });
  const call = (action, other = {}) =>
    `await tools.scratchpad(${JSON.stringify({ action, name: "work.json", ...other })})`;
  const run = (script) => runCode(parent, script);
  const read = call("read");
  const list = 'await tools.scratchpad({action:"list"})';
  const expectStatus = async (value) =>
    assert.match(
      await run(`text("STATUS:" + JSON.parse((${read}).text).status)`),
      new RegExp(`^STATUS:${value}$`, "m"),
    );
  const go = async (id) => assert.equal((await parent.navigateTree(id)).cancelled, false);

  assert.match(await run(`text((${list}).items.length)`), /^0$/m);
  const original = '{"status":"new","privateMarker":"not-output ✓"}\r\n';
  const output = await run(`
    ${call("write", { text: original })};
    const item = ${read};
    if (item.text !== ${JSON.stringify(original)}) throw new Error("text changed");
    text(item.name);
  `);
  assert.match(output, /^work\.json$/m);
  assert.doesNotMatch(output, /not-output/);
  const index = await run(`text("INDEX:" + JSON.stringify((${list}).items))`);
  assert.deepEqual(JSON.parse(index.match(/^INDEX:(.+)$/m)[1]), [
    { name: "work.json", bytes: Buffer.byteLength(original) },
  ]);
  const base = parent.sessionManager.getLeafId();

  const changed = await run(`
    const item = ${read};
    const board = JSON.parse(item.text);
    board.status = "active";
    await tools.scratchpad({action:"write",name:item.name,text:JSON.stringify(board)});
    text("Updated status");
  `);
  assert.match(changed, /^Updated status$/m);
  assert.doesNotMatch(changed, /not-output/);
  const active = parent.sessionManager.getLeafId();
  await expectStatus("active");
  await go(base);
  await expectStatus("new");

  await run(call("write", { text: '{"status":"queued"}' }));
  await expectStatus("queued");
  await run(`${call("delete")}; text((${list}).items.length)`).then((output) => assert.match(output, /^0$/m));
  await go(active);
  await expectStatus("active");

  const before = parent.sessionManager
    .getBranch()
    .find((entry) => entry.type === "message" && entry.message.role === "user");
  assert(before);
  // Persist Pi's real compaction entry without calling a summarization model.
  const keep = parent.sessionManager
    .getBranch()
    .findLast((entry) => entry.type === "message" && entry.message.role === "user");
  assert(keep && keep.id !== before.id);
  parent.sessionManager.appendCompaction("Synthetic summary", keep.id, 1000);
  assert(parent.sessionManager.getBranch().some((entry) => entry.type === "compaction"));
  await parent.reload();
  await expectStatus("active");

  const reopened = sdk.SessionManager.open(parent.sessionManager.getSessionFile());
  const restored = reopened
    .getBranch()
    .filter((entry) => entry.type === "custom" && entry.customType === "scratchpad.item.v1");
  assert.equal(restored.at(-1).data.text, '{"status":"active","privateMarker":"not-output ✓"}');
});
