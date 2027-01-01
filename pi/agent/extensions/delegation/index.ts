import { randomUUID } from "node:crypto";
import { statSync } from "node:fs";
import { resolve } from "node:path";
import type { Usage } from "@earendil-works/pi-ai";
import { type ExtensionAPI, type ExtensionContext, SessionManager } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { usageSince } from "../shared/usage.ts";
import { type ChildRuntime, closeChild, startChild } from "./child.ts";
import { type ChildRecord, createChildSession, entryType, openChild, restoreChildren } from "./storage.ts";

const parameters = Type.Object(
  {
    prompt: Type.String({ description: "Task for a new child, or the next prompt for an existing child." }),
    handle: Type.Optional(
      Type.String({
        description:
          "Opaque handle from an earlier result.details.handle. Omit to start a child. Follow-ups currently accept only handle and prompt.",
      }),
    ),
    cwd: Type.Optional(
      Type.String({
        minLength: 1,
        description:
          "Working directory for a new child. Relative paths resolve against the parent cwd; defaults to the parent cwd.",
      }),
    ),
    thinkingLevel: Type.Optional(
      Type.Enum(["off", "minimal", "low", "medium", "high", "xhigh", "max"], {
        description:
          "Thinking level for a new child. Defaults to the parent thinking level; Pi clamps to model support.",
      }),
    ),
    systemPrompt: Type.Optional(
      Type.Union(
        [
          Type.Object({ append: Type.String() }, { additionalProperties: false }),
          Type.Object({ replace: Type.String() }, { additionalProperties: false }),
        ],
        {
          description:
            "Append instruction text or replace the base system prompt for a new child. Omit for Pi discovery.",
        },
      ),
    ),
    tools: Type.Optional(
      Type.Array(Type.String(), {
        description:
          "Active tool names for a new child. Omit to use Pi settings; [] starts with no active tools. Callable extension tools retain their exposure rules.",
      }),
    ),
    provider: Type.Optional(
      Type.String({ description: "Provider for a new child. Defaults to the parent's selected provider." }),
    ),
    model: Type.Optional(
      Type.String({
        description: "Model ID within the chosen provider for a new child. Defaults to the parent's selected model ID.",
      }),
    ),
  },
  { additionalProperties: false },
);
const childrenSchema = Type.Object({
  content: Type.Array(Type.Object({ type: Type.Literal("text"), text: Type.String() })),
  details: Type.Object({
    children: Type.Array(
      Type.Object({
        handle: Type.String(),
        prompt: Type.String(),
        status: Type.Union(
          ["running", "stopping", "interrupted", "completed", "failed"].map((value) => Type.Literal(value)),
        ),
      }),
    ),
  }),
});
const resultSchema = Type.Object({
  content: Type.Array(Type.Object({ type: Type.Literal("text"), text: Type.String() })),
  details: Type.Object({
    handle: Type.String({ description: "Opaque handle for follow-up prompts in this parent session." }),
  }),
  usage: Type.Object(
    {
      input: Type.Number({ description: "Input tokens excluding cache reads and writes." }),
      output: Type.Number({ description: "Output tokens, including reasoning tokens when reported." }),
      cacheRead: Type.Number({ description: "Input tokens read from the prompt cache." }),
      cacheWrite: Type.Number({ description: "Input tokens written to the prompt cache." }),
      cacheWrite1h: Type.Optional(
        Type.Number({ description: "Subset of cacheWrite with one-hour retention. Omitted when not reported." }),
      ),
      reasoning: Type.Optional(
        Type.Number({ description: "Subset of output used for reasoning. Omitted when not reported." }),
      ),
      totalTokens: Type.Number({ description: "Total tokens reported by Pi." }),
      cost: Type.Object({
        input: Type.Number({ description: "Estimated input cost in USD." }),
        output: Type.Number({ description: "Estimated output cost in USD." }),
        cacheRead: Type.Number({ description: "Estimated cache-read cost in USD." }),
        cacheWrite: Type.Number({ description: "Estimated cache-write cost in USD." }),
        total: Type.Number({ description: "Total cost in USD, provider-reported when totalFromProvider is true." }),
        totalFromProvider: Type.Optional(
          Type.Boolean({ description: "True only when every contributing total is provider-reported, not estimated." }),
        ),
      }),
    },
    {
      description:
        "Tokens and USD cost newly recorded by the child, including tool and summary usage. Follow-ups exclude already reported entries; reasoning and cacheWrite1h are subsets, not extra tokens.",
    },
  ),
});

type Child = {
  record: ChildRecord;
  live?: ChildRuntime;
  memory?: SessionManager;
  // Keep deferred failures observable without an unhandled background rejection.
  cleanup?: Promise<Error | undefined>;
  operation?: { done: Promise<void>; stop: AbortController };
};

type PendingUsage = {
  owner: string;
  source?: Pick<ChildRecord, "provider" | "model">;
  excludedBy?: string;
  usage?: Usage;
};

// Only delegated in-memory ledgers retain descendants across runtime teardown.
// Weak keys tie those checkpoints to the owning conversation, not to the runtime.
const memoryChildren = new WeakMap<ExtensionContext["sessionManager"], Map<string, Child>>();

export default function delegation(pi: ExtensionAPI): void {
  const children = new Map<string, Child>();
  // Join the persisted exclusion with the finalized nested result. Pi can reuse call IDs.
  let currentTurn = new Map<string, PendingUsage | null>();
  const executing = new Map<string, { remaining: number; pending: PendingUsage | null }>();
  const accountLateUsage = (callId: string, pending: PendingUsage, ctx: ExtensionContext) => {
    const { excludedBy, source, usage } = pending;
    if (!excludedBy || !source || !usage) return;
    pending.usage = undefined;

    const manager = ctx.sessionManager;
    if (pending.owner !== manager.getSessionId() || !manager.getBranch().some((entry) => entry.id === excludedBy)) {
      return;
    }
    if (usage.totalTokens || usage.cost.total) {
      pi.appendUsage({ kind: "subagent", ...source, usage, note: callId });
    }
  };

  pi.on("tool_execution_start", (event, ctx) => {
    if (event.toolName !== "delegate" || !event.parentToolCallId) return;
    const id = event.toolCallId;
    const active = executing.get(id);
    if (active) {
      // Final results with an overlapping ID cannot be assigned to either call safely.
      active.remaining++;
      active.pending = null;
      currentTurn.set(id, null);
    } else {
      const pending = currentTurn.has(id) ? null : { owner: ctx.sessionManager.getSessionId() };
      currentTurn.set(id, pending);
      executing.set(id, { remaining: 1, pending });
    }
  });
  pi.on("tool_execution_end", (event, ctx) => {
    if (event.toolName !== "delegate" || !event.parentToolCallId) return;
    const id = event.toolCallId;
    const active = executing.get(id);
    if (!active) return;
    if (--active.remaining === 0) executing.delete(id);
    if (!active.pending) return;
    active.pending.usage = (event.result as { usage?: Usage }).usage;
    accountLateUsage(id, active.pending, ctx);
  });
  pi.on("turn_end", (event, ctx) => {
    const candidates = currentTurn;
    currentTurn = new Map();
    for (const entryId of event.toolResultEntryIds) {
      const entry = ctx.sessionManager.getEntry(entryId);
      if (entry?.type !== "message" || entry.message.role !== "toolResult" || !entry.message.isError) continue;
      for (const call of entry.message.nestedCalls?.calls ?? []) {
        if (call.name !== "delegate" || call.status !== "unfinished") continue;
        const pending = candidates.get(call.id);
        if (!pending) continue;
        pending.excludedBy = entryId;
        accountLateUsage(call.id, pending, ctx);
      }
    }
  });
  pi.on("agent_settled", () => currentTurn.clear());

  let ready = true;
  const assertReady = () => {
    if (!ready) throw new Error("Delegation is restoring parent branch state; reload if restoration failed");
  };
  const closeChildren = async () => {
    const closing = [...children.values()];
    children.clear();
    for (const child of closing) child.operation?.stop.abort();
    const results = await Promise.all(
      closing.map(async (child) => {
        await child.operation?.done;
        const error = await child.cleanup;
        child.cleanup = undefined;
        return error;
      }),
    );
    const errors = results.filter((error) => error !== undefined);
    if (errors.length) throw new AggregateError(errors, errors.map(String).join("; "));
  };
  const save = (child: Child, toolCallId?: string) => {
    if (child.live) {
      const session = child.live.session;
      child.record.leafId = session.sessionManager.getLeafId();
      child.record.thinkingLevel = session.thinkingLevel;
      if (session.model) {
        child.record.provider = session.model.provider;
        child.record.model = session.model.id;
      }
    }
    pi.appendEntry(entryType, { ...child.record, toolCallId });
  };
  pi.on("session_start", (_event, ctx) => {
    children.clear();
    const retained = memoryChildren.get(ctx.sessionManager);
    for (const [handle, child] of retained ?? []) children.set(handle, child);
    retained?.clear();
    for (const [handle, record] of restoreChildren(ctx)) children.set(handle, { record });
  });
  pi.on("session_before_tree", (_event, ctx) => {
    if (!ready || [...children.values()].some((child) => child.operation)) {
      if (ctx.hasUI) ctx.ui.notify("Wait for delegation calls and cancellation cleanup before navigating", "warning");
      return { cancel: true };
    }
  });
  pi.on("session_tree", async (_event, ctx) => {
    ready = false;
    await closeChildren();
    for (const [handle, record] of restoreChildren(ctx)) children.set(handle, { record });
    ready = true;
  });
  pi.on("session_shutdown", async (event, ctx) => {
    const retained = event.reason === "quit" ? memoryChildren.get(ctx.sessionManager) : undefined;
    const checkpoints = [...children];
    try {
      await closeChildren();
    } finally {
      for (const [handle, child] of checkpoints) retained?.set(handle, child);
    }
  });
  const namespace = { name: "delegation", description: "Run child Pi sessions and discover their conversations." };
  pi.registerTool({
    name: "delegates",
    label: "Delegates",
    description: "List this parent's child sessions without starting work.",
    exposure: "codemode",
    namespace,
    parameters: Type.Object({}, { additionalProperties: false }),
    outputSchema: childrenSchema,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    async execute(_id, _params, signal) {
      signal?.throwIfAborted();
      assertReady();
      const entries = [...children.values()].map(({ record: { handle, prompt, status } }) => ({
        handle,
        prompt,
        status,
      }));
      const result = {
        content: [{ type: "text" as const, text: JSON.stringify(entries) }],
        details: { children: entries },
      };
      return { ...result, structuredContent: result };
    },
  });
  pi.registerTool({
    name: "delegate",
    label: "Delegate",
    description:
      "Run a task in a child session (subagent). Returns its answer and a handle for follow-up prompts. Continue with only handle and prompt.",
    exposure: "codemode",
    namespace,
    parameters,
    outputSchema: resultSchema,
    async execute(toolCallId, params, signal, _onUpdate, ctx) {
      signal?.throwIfAborted();
      assertReady();
      if (
        params.handle !== undefined &&
        [params.systemPrompt, params.tools, params.provider, params.model, params.cwd, params.thinkingLevel].some(
          (value) => value !== undefined,
        )
      ) {
        throw new Error("A follow-up accepts only handle and prompt");
      }
      const handle = params.handle ?? randomUUID();
      let child = children.get(handle);
      let manager = child?.memory;
      if (params.handle === undefined) {
        if (!ctx.model) throw new Error("No parent model selected");
        const provider = params.provider ?? ctx.model.provider;
        const model = params.model ?? ctx.model.id;
        if (!ctx.modelRegistry.find(provider, model)) throw new Error(`Unknown model: ${provider}/${model}`);
        const cwd = resolve(ctx.cwd, params.cwd ?? ".");
        if (!statSync(cwd).isDirectory()) throw new Error(`Child cwd is not a directory: ${cwd}`);
        manager = createChildSession(ctx, cwd);
        child = {
          record: {
            version: 1,
            owner: ctx.sessionManager.getSessionId(),
            handle,
            prompt: params.prompt,
            status: "running",
            sessionFile: manager.getSessionFile(),
            sessionId: manager.getSessionId(),
            systemPrompt: params.systemPrompt,
            tools: params.tools,
            provider,
            model,
            thinkingLevel: params.thinkingLevel ?? ctx.thinkingLevel,
            reportedEntryCount: 0,
            leafId: null,
          },
        };
        if (!manager.getSessionFile()) {
          child.memory = manager;
          memoryChildren.set(manager, new Map());
        }
        children.set(handle, child);
      }
      if (!child) throw new Error("Unknown delegation handle for this session");
      const cleanup = child.cleanup;
      if (cleanup) {
        const error = await cleanup;
        signal?.throwIfAborted();
        assertReady();
        if (children.get(handle) !== child)
          throw new Error("Delegated conversation was closed while waiting for cleanup");
        if (child.cleanup === cleanup) child.cleanup = undefined;
        if (error)
          throw new Error(
            `Delegate ${handle}: cleanup from the previous turn failed: ${error.message}\n` +
              "This prompt was not processed. The previous turn's result is unchanged. " +
              "Inspect the cause before deciding whether to retry this prompt with the same handle.",
            { cause: error },
          );
      }
      if (child.operation) throw new Error("This child already has a call in progress or is stopping");
      const done = Promise.withResolvers<void>();
      const stop = new AbortController();
      child.operation = { done: done.promise, stop };
      child.record.status = "running";
      const active = child;
      const abort = () => {
        active.record.status = "stopping";
        void active.live?.session.abort();
      };
      stop.signal.addEventListener("abort", abort, { once: true });
      const forwardAbort = () => stop.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      const pending = currentTurn.get(toolCallId);
      let resultCallId: string | undefined = toolCallId;
      const reportUsage = () => {
        const ledger = active.live?.session.sessionManager ?? manager;
        const usage = usageSince(ledger ?? SessionManager.inMemory(ctx.cwd), active.record.reportedEntryCount);
        if (ledger) active.record.reportedEntryCount = ledger.getEntryCount();
        const callId = resultCallId;
        // If saving fails, the error path reports from the advanced cursor.
        resultCallId = undefined;
        save(active, callId);
        if (pending) {
          const { provider, model } = active.record;
          pending.source = { provider, model };
        }
        return usage;
      };
      try {
        let answer = "";
        save(child, toolCallId);
        if (!child.live) {
          if (!manager) {
            manager = openChild(child.record);
            const context = manager.buildSessionContext();
            if (context.model) {
              child.record.provider = context.model.provider;
              child.record.model = context.model.modelId;
            }
            child.record.thinkingLevel =
              (context.thinkingLevel as ChildRecord["thinkingLevel"]) ?? child.record.thinkingLevel;
          }
          child.live = await startChild(ctx, child.record, manager);
        }
        const { session, waitForRefreshes } = child.live;
        stop.signal.throwIfAborted();
        const runtime = session.modelRuntime;
        const refreshed = await runtime.refresh({ allowNetwork: false, signal: stop.signal });
        if (refreshed.errors.size)
          throw new Error(`Child provider refresh failed: ${[...refreshed.errors.values()].join("; ")}`);
        await waitForRefreshes(stop.signal);
        stop.signal.throwIfAborted();
        // A model may exist only in the cached catalog loaded by the refresh.
        const { provider, model } = child.record;
        if (!runtime.getModel(provider, model)) throw new Error(`Child model is unavailable: ${provider}/${model}`);
        await session.prompt(params.prompt);
        const last = session.messages.findLast((message) => message.role === "assistant");
        stop.signal.throwIfAborted();
        if (last?.stopReason !== "stop") throw new Error(last?.errorMessage ?? "Child did not finish successfully");
        child.record.status = "completed";
        answer = session.getLastAssistantText() ?? "";
        stop.signal.throwIfAborted();
        const result = {
          content: [{ type: "text" as const, text: answer }],
          details: { handle },
          usage: { ...reportUsage() },
        };
        return { ...result, structuredContent: result };
      } catch (error) {
        child.record.status = stop.signal.aborted ? "interrupted" : "failed";
        return {
          content: [{ type: "text" as const, text: error instanceof Error ? error.message : String(error) }],
          details: { handle },
          isError: true,
          usage: reportUsage(),
        };
      } finally {
        signal?.removeEventListener("abort", forwardAbort);
        stop.signal.removeEventListener("abort", abort);
        child.cleanup = (child.live ? closeChild(child.live) : Promise.resolve())
          .finally(() => save(active))
          .then(
            () => undefined,
            (error: unknown) => {
              const failure = error instanceof Error ? error : new Error(String(error));
              const message = `Delegate ${handle} cleanup failed: ${failure.message}`;
              try {
                if (ctx.hasUI) ctx.ui.notify(message, "warning");
                else console.error(message);
              } catch (notificationError) {
                console.error(message, notificationError);
              }
              return failure;
            },
          )
          .finally(() => {
            active.live = undefined;
            active.operation = undefined;
            done.resolve();
          });
      }
    },
  });
}
