import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import { matchesKey, truncateToWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";
import { sanitizeTerminalText as clean } from "@juicesharp/rpiv-todo/tool/sanitize.ts";
import { colors, outcome, type Task, workState } from "./tasks.ts";

export async function inspectTask(ctx: ExtensionContext, tasks: readonly Task[], selected?: number) {
  const { goals, work, mark } = workState(tasks);
  const items = [...goals, ...work];
  let index = Math.max(
    0,
    items.findIndex((t) => t.id === selected),
  );
  await ctx.ui.custom<void>(
    (tui, theme, _, finish) => ({
      invalidate() {},
      handleInput(key) {
        if (matchesKey(key, "escape") || matchesKey(key, "enter") || key === "q") return finish();
        if (matchesKey(key, "down") || key === "j") index = Math.min(Math.max(0, items.length - 1), index + 1);
        if (matchesKey(key, "up") || key === "k") index = Math.max(0, index - 1);
        tui.requestRender();
      },
      render(width) {
        const w = Math.max(1, width - 4);
        const heading = (s: string) => theme.bold(theme.fg("mdHeading", s));
        const t = items[index];
        const rows: string[] = [];
        if (t) {
          rows.push(heading(goals.length === 1 ? "Outcome" : "Outcomes"));
          if (!goals.length) rows.push("No outcome recorded.");
          for (const goal of goals.slice(0, 3))
            rows.push(
              theme.bold(theme.fg(colors[mark(goal)], truncateToWidth(`${mark(goal)} ${clean(goal.subject)}`, w))),
            );
          if (goals.length > 3) rows.push(`+ ${goals.length - 3} more`);
          const note = wrapTextWithAnsi(clean(t.description || "No note recorded."), w);
          const space = Math.max(1, tui.terminal.rows - rows.length - 10);
          const n = Math.min(items.length, Math.max(1, space - Math.min(note.length, Math.floor(space / 2))));
          const start = Math.max(0, Math.min(index - Math.floor(n / 2), items.length - n));
          rows.push("", theme.fg("dim", "Work   ↑ ↓"));
          for (const item of items.slice(start, start + n)) {
            const prefix = outcome(item) ? "Outcome · " : "";
            const cursor = item === t ? theme.fg("accent", "› ") : "  ";
            rows.push(cursor + theme.fg(colors[mark(item)], `${mark(item)} ${prefix}${clean(item.subject)}`));
          }
          rows.push(
            "",
            theme.bold(`${outcome(t) ? "Outcome" : "Task"} #${t.id} · ${clean(t.subject)}`),
            ...note.slice(0, Math.max(1, space - n)),
          );
          if (t.blockedBy?.length) rows.push(`Prerequisites: ${t.blockedBy.map((n) => `#${n}`).join(", ")}`);
        } else rows.push("No work recorded.");
        return [...rows, "", theme.fg("dim", "Esc  close")].map((row) => `  ${truncateToWidth(row, w)}`);
      },
    }),
    { overlay: true, overlayOptions: { width: "85%", maxHeight: "95%", anchor: "center" } },
  );
}
