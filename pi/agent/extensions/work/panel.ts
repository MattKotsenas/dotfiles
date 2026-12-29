import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import { type TUI, visibleWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";
import { sanitizeTerminalText as clean } from "@juicesharp/rpiv-todo/tool/sanitize.ts";
import { card } from "../shared/workbench.ts";
import { inspectTask } from "./task-inspector.ts";
import { colors, type Task, workRows } from "./tasks.ts";

export function workPanel(
  ctx: ExtensionContext,
  tui: TUI,
  tasksForDisplay: () => readonly Task[],
  collapsed: () => boolean,
) {
  const fg = ctx.ui.theme.fg.bind(ctx.ui.theme);
  let targets = new Map<number, number>();
  return card(
    ctx,
    (width, head) => {
      targets = new Map();
      const tasks = tasksForDisplay();
      if (!tasks.length) return [];
      const {
        goals,
        work,
        mark,
        rollup,
        rows: visible,
      } = workRows(tasks, (t) => wrapTextWithAnsi(clean(t.subject), Math.max(1, width - 2)), tui.terminal.rows);
      const summary = rollup(fg);
      const rows = ["", visibleWidth(summary) + 5 <= width ? head("WORK", summary) : summary];
      function add(t: Task) {
        const color = colors[mark(t)];
        for (const [i, s] of (visible.get(t) ?? []).entries()) {
          targets.set(rows.length, t.id);
          rows.push(fg(color, (i ? "  " : `${mark(t)} `) + s));
        }
      }
      for (const t of goals) add(t);
      if (work.length && work.length <= width + 1)
        rows.push(
          work
            .map(mark)
            .map((symbol) => fg(colors[symbol], symbol))
            .join(""),
        );
      if (collapsed()) return rows;
      for (const t of work) add(t);
      if (visible.size < tasks.length) rows.push(fg("dim", `  + ${tasks.length - visible.size} more`));
      return rows;
    },
    (y) => void inspectTask(ctx, tasksForDisplay(), targets.get(y)),
  );
}
