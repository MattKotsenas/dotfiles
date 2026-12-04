import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

const entryType = "scratchpad.item.v1";
const maxItemBytes = 64 * 1024;
type Change = { name: string; text: string | null };

const name = Type.String({
  minLength: 1,
  maxLength: 120,
  pattern: "^[^\\s/\\\\]+$",
  description: "Stable item name, e.g. work.json or plan.md.",
});
const output = Type.Union([
  Type.Object({ action: Type.Literal("list"), items: Type.Array(Type.Object({ name, bytes: Type.Integer() })) }),
  Type.Object({ action: Type.Literal("read"), name, text: Type.String() }),
  Type.Object({ action: Type.Union([Type.Literal("write"), Type.Literal("delete")]), name }),
]);

export default function (pi: ExtensionAPI) {
  pi.registerTool({
    name: "scratchpad",
    label: "Scratchpad",
    description:
      "Use the scratchpad for notes or data you expect to read or update later in this conversation. Prefer a stable scratch item to temp notes for checklists, progress, decisions, or findings. In codemode, read the item, transform its text, and write the result back under the same name. Use regular files for build outputs, logs, or programs that need a path. Items follow the active conversation branch across compaction and resume. Text is retained in session history, even after deletion; keep secrets out.",
    parameters: Type.Object({
      action: Type.Union([Type.Literal("list"), Type.Literal("read"), Type.Literal("write"), Type.Literal("delete")]),
      name: Type.Optional(name),
      text: Type.Optional(
        Type.String({ description: "Exact text for write, up to 64 KiB in UTF-8. Replaces the item." }),
      ),
    }),
    outputSchema: output,
    async execute(_id, args, _signal, _update, ctx) {
      const items = new Map<string, string>();
      for (const entry of ctx.sessionManager.getBranch()) {
        if (entry.type !== "custom" || entry.customType !== entryType) continue;
        const change = entry.data as Change;
        if (change.text === null) items.delete(change.name);
        else items.set(change.name, change.text);
      }
      const result = <T>(structuredContent: T, text: string) => ({
        content: [{ type: "text" as const, text }],
        details: undefined,
        structuredContent,
      });
      const { action, name, text } = args;
      if (action === "list") {
        const index = [...items].map(([name, text]) => ({ name, bytes: Buffer.byteLength(text) }));
        return result(
          { action, items: index },
          index.map(({ name, bytes }) => `${name} (${bytes} bytes)`).join("\n") || "Scratchpad is empty.",
        );
      }
      if (!name) throw new Error("An item name is required.");
      if (action === "read") {
        const value = items.get(name);
        if (value === undefined) throw new Error(`No scratch item named ${name}.`);
        return result({ action, name, text: value }, value);
      }
      if (action === "write") {
        if (text === undefined) throw new Error("Text is required for write.");
        if (Buffer.byteLength(text) > maxItemBytes)
          throw new Error(
            "Scratch items are limited to 64 KiB of UTF-8 text. Use a regular file for larger artifacts.",
          );
        if (items.get(name) !== text) pi.appendEntry(entryType, { name, text } satisfies Change);
        return result({ action, name }, `Saved ${name}.`);
      }
      if (!items.has(name)) throw new Error(`No scratch item named ${name}.`);
      pi.appendEntry(entryType, { name, text: null } satisfies Change);
      return result({ action, name }, `Removed ${name} from the active branch.`);
    },
  });
}
