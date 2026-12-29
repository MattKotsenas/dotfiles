import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import type { TUI } from "@earendil-works/pi-tui";
import { card } from "../shared/workbench.ts";
import type { CostSnapshot } from "./model.ts";

export function costPanel(ctx: ExtensionContext, tui: TUI, read: () => CostSnapshot | undefined) {
  const fg = ctx.ui.theme.fg.bind(ctx.ui.theme);
  let cumulative = false;
  return card(
    ctx,
    (width, head) => {
      const cost = read();
      if (!cost) return [];
      let total = 0;
      const values = cost.activities
        .map((a) => {
          total += a.cost;
          return cumulative ? total : a.cost;
        })
        .slice(-width);
      const peak = Math.max(...values, 1e-9);
      const spark = values
        .map((n) => fg(n === peak ? "mdHeading" : "accent", " ▁▂▃▄▅▆▇█"[Math.ceil((8 * n) / peak)]))
        .join("");
      return [
        "",
        head(cumulative ? "CUMULATIVE" : "COST", `$${cost.total.toFixed(2)}`),
        ...(cost.baseline ? [head("SINCE MARK", `$${cost.footerCost.toFixed(2)}`)] : []),
        spark + fg("dim", "·".repeat(width - values.length)),
      ];
    },
    () => {
      cumulative = !cumulative;
      tui.requestRender(true);
    },
  );
}
