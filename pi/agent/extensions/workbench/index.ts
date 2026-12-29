import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { collectPanels } from "../shared/workbench.ts";
import { mount } from "./host.ts";

export default function workbench(pi: ExtensionAPI) {
  let host: ReturnType<typeof mount>;
  pi.on("session_start", (_, ctx) => {
    if (ctx.mode !== "tui") return;
    ctx.ui.setWidget("workbench", (tui) => {
      host?.dispose();
      const panels = collectPanels(pi, ctx, tui);
      host = panels.length ? mount(tui, panels, (visible) => pi.events.emit("workbench:visible", visible)) : undefined;
      return {
        invalidate() {},
        render() {
          // A replacement root stops rendering the sidebar, but still renders Pi's widgets.
          host?.syncVisibility();
          return [];
        },
      };
    });
  });
  pi.on("session_shutdown", (_, ctx) => {
    host?.dispose();
    host = undefined;
    if (ctx.mode === "tui") ctx.ui.setWidget("workbench", undefined);
  });
}
