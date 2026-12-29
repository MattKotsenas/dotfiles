import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

// Keep the existing Powerline statuses when the sidebar is absent or too small.
export function adaptiveStatus(pi: ExtensionAPI) {
  let visible = false;
  const values = new Map<string, string | undefined>();
  let unsubscribe: (() => void) | undefined;
  pi.on("session_start", (_, ctx) => {
    unsubscribe?.();
    values.clear();
    visible = false;
    if (ctx.mode !== "tui") return;
    unsubscribe = pi.events.on("workbench:visible", (value) => {
      if (typeof value !== "boolean" || visible === value) return;
      visible = value;
      for (const [key, text] of values) ctx.ui.setStatus(key, visible ? undefined : text);
    });
  });
  pi.on("session_shutdown", () => {
    unsubscribe?.();
    values.clear();
    visible = false;
  });
  return (ctx: ExtensionContext, key: string, value: string | undefined) => {
    values.set(key, value);
    if (!visible) ctx.ui.setStatus(key, value);
  };
}
