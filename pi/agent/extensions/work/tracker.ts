import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { type TUI, truncateToWidth } from "@earendil-works/pi-tui";
import { getMaxWidgetLines } from "@juicesharp/rpiv-todo/config.ts";
import register from "@juicesharp/rpiv-todo/index.ts";
import { getRenderState } from "@juicesharp/rpiv-todo/state/store.ts";
import { TodoOverlay as Stock } from "@juicesharp/rpiv-todo/todo-overlay.ts";
import { sanitizeTerminalText as clean } from "@juicesharp/rpiv-todo/tool/sanitize.ts";
import { registerPanel } from "../shared/workbench.ts";
import { workPanel } from "./panel.ts";
import { inspectTask } from "./task-inspector.ts";
import { active, colors, dropped, workState } from "./tasks.ts";

export function registerWork(pi: ExtensionAPI) {
  let visible = false,
    collapsed = false;
  let tui: TUI | undefined;
  function tasks() {
    const list = getRenderState().tasks;
    return getMaxWidgetLines() && list.some((t) => !dropped(t)) ? list : [];
  }
  function redraw() {
    tui?.requestRender(true);
  }
  // Keep the upstream tool, storage, replay and shortcut. Replace only the overlay.
  class TodoOverlay extends Stock {
    override update() {
      redraw();
    }
    override hideCompletedTasksFromPreviousTurn() {}
    override isRegistered() {
      return !!tasks().length;
    }
    override toggleCollapse() {
      collapsed = !collapsed;
      redraw();
    }
  }
  register(pi, async () => ({ TodoOverlay }));
  registerPanel(pi, 10, (ctx, screen) => workPanel(ctx, screen, tasks, () => collapsed));
  pi.events.on("workbench:visible", (value) => {
    visible = value === true;
    redraw();
  });
  pi.on("session_start", (_, ctx) => {
    if (ctx.mode !== "tui") return;
    ctx.ui.setWidget("work-inline", (screen, theme) => {
      tui = screen;
      return {
        invalidate() {},
        render(width) {
          const expanded = ctx.ui.getToolsExpanded?.() && !collapsed;
          if (visible) return [];
          const list = tasks();
          if (!list.length) return [];
          const { goals, work, rollup, mark } = workState(list);
          if (expanded)
            return [...goals, ...work]
              .slice(0, Math.min(getMaxWidgetLines(), Math.max(1, Math.floor(screen.terminal.rows / 3))))
              .map((t) => truncateToWidth(theme.fg(colors[mark(t)], `${mark(t)} #${t.id} ${clean(t.subject)}`), width));
          const focus = work.find(active) ?? goals.find((t) => t.status === "pending") ?? goals[0] ?? work[0];
          const summary = rollup(theme.fg.bind(theme));
          const label =
            collapsed && work.length ? "" : theme.fg(colors[mark(focus)], `${mark(focus)} ${clean(focus.subject)}`);
          return [truncateToWidth([summary, label].filter(Boolean).join("  "), width)];
        },
        handleMouse(e) {
          if (e.type === "click" && e.button === "left" && !e.ctrl && !e.alt && !e.shift) {
            void inspectTask(ctx, tasks());
            return { handled: true };
          }
        },
      };
    });
  });
  pi.on("session_tree", redraw);
  pi.on("turn_end", redraw);
  pi.on("session_shutdown", (_, ctx) => {
    collapsed = false;
    visible = false;
    tui = undefined;
    if (ctx.mode === "tui") ctx.ui.setWidget("work-inline", undefined);
  });
  pi.registerCommand("work", {
    description: "Inspect outcomes and tasks",
    handler: async (_, ctx) => {
      if (ctx.mode === "tui") await inspectTask(ctx, tasks());
    },
  });
}
