import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { type Component, type TUI, truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";

type PanelFactory = (ctx: ExtensionContext, tui: TUI) => Component;
type Add = (order: number, create: PanelFactory) => void;

// All extension factories run before session_start. Collect synchronously on
// each mount so neither load order nor a previous session supplies the panels.
export function registerPanel(pi: ExtensionAPI, order: number, create: PanelFactory) {
  pi.events.on("workbench:collect", (add) => (add as Add)(order, create));
}
export function collectPanels(pi: ExtensionAPI, ctx: ExtensionContext, tui: TUI) {
  const panels: { order: number; create: PanelFactory }[] = [];
  const add: Add = (order, create) => {
    panels.push({ order, create });
  };
  pi.events.emit("workbench:collect", add);
  return panels.sort((a, b) => a.order - b.order).map(({ create }) => create(ctx, tui));
}

export function card(
  ctx: ExtensionContext,
  render: (width: number, heading: (name: string, value: string) => string) => string[],
  click: (row: number) => void,
): Component {
  const fg = ctx.ui.theme.fg.bind(ctx.ui.theme);
  return {
    invalidate() {},
    render(width) {
      const w = Math.max(1, width - 4);
      const heading = (label: string, val: string) =>
        fg("dim", label) + " ".repeat(Math.max(1, w - visibleWidth(label) - visibleWidth(val))) + val;
      return render(w, heading).map((row) => truncateToWidth(fg("borderMuted", "│ ") + row, width));
    },
    handleMouse(e) {
      if (e.type === "click" && e.button === "left" && !e.shift && !e.alt && !e.ctrl) {
        click(e.y);
        return { handled: true, requestRender: true };
      }
    },
  };
}
