import type { CacheWarmingMode, ExtensionContext, SessionEntry } from "@earendil-works/pi-coding-agent";

import { matchesKey, replaceControlCharacters, stripTerminalSequences, truncateToWidth } from "@earendil-works/pi-tui";
import { card } from "../shared/workbench.ts";

// Cache hits measure reused prompt tokens, not output or remaining context capacity.
export function contextDetails(branch: readonly SessionEntry[], mode: CacheWarmingMode): string[] {
  let input = 0,
    read = 0,
    write = 0,
    compactions = 0,
    latest = "—";
  let refreshes = 0,
    warmingCost = 0;
  let lastRefresh: string | undefined;
  const hit = (cached: number, total: number) => (total > 0 ? `${((100 * cached) / total).toFixed(1)}%` : "—");
  for (const entry of branch) {
    if (entry.type === "usage" && entry.kind === "cache_warm") {
      refreshes++;
      warmingCost += entry.usage.cost.total;
      lastRefresh = entry.timestamp;
    }
    if (entry.type === "compaction") compactions++;
    if (entry.type !== "message" || entry.message.role !== "assistant") continue;
    const u = entry.message.usage;
    latest = hit(u.cacheRead, u.input + u.cacheRead + u.cacheWrite);
    input += u.input;
    read += u.cacheRead;
    write += u.cacheWrite;
  }
  const row = (key: string, value: number | string) => key.padEnd(20) + value.toLocaleString("en-US");
  return [
    "Cache hits",
    row("Latest request", latest),
    row("Active branch", hit(read, input + read + write)),
    row("Compactions", compactions),
    "",
    "Cache warming · active branch",
    row("Warming mode", mode),
    row("Refreshes", refreshes),
    ...(lastRefresh
      ? [row("Warming cost", `$${warmingCost.toFixed(4)}`), row("Last refresh", new Date(lastRefresh).toUTCString())]
      : []),
    "/session · live warming status",
  ];
}

export async function showContext(ctx: ExtensionContext, mode: CacheWarmingMode) {
  const stats = contextDetails(ctx.sessionManager.getBranch(), mode);
  await ctx.ui.custom<void>(
    (_, theme, __, finish) => ({
      invalidate() {},
      handleInput(key) {
        if (matchesKey(key, "escape") || matchesKey(key, "enter") || key === "q") finish();
      },
      render(width) {
        return [theme.bold(theme.fg("mdHeading", "Context")), "", ...stats, "", theme.fg("dim", "Esc  close")].map(
          (row) => `  ${truncateToWidth(row, Math.max(1, width - 4))}`,
        );
      },
    }),
    { overlay: true, overlayOptions: { width: "85%", maxHeight: "95%", anchor: "center" } },
  );
}

export function sessionPanel(ctx: ExtensionContext, open: () => void) {
  const fg = ctx.ui.theme.fg.bind(ctx.ui.theme);
  return card(
    ctx,
    (width, head) => {
      const usage = ctx.getContextUsage(),
        p = usage?.percent;
      const n = Math.max(0, Math.min(width, Math.round(((p ?? 0) * width) / 100)));
      return [
        "",
        head("CONTEXT", p == null || !usage ? "—" : `${Math.round(p)}% / ${Math.round(usage.contextWindow / 1000)}k`),
        fg((p ?? 0) > 90 ? "error" : (p ?? 0) > 70 ? "warning" : "accent", "━".repeat(n)) +
          fg("dim", "─".repeat(width - n)),
        "",
        head(
          "MODEL",
          replaceControlCharacters(
            stripTerminalSequences([ctx.model?.id, ctx.thinkingLevel].filter(Boolean).join(" ")),
          ),
        ),
      ];
    },
    open,
  );
}
