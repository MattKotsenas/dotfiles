import { type Component, HStack, isViewportTUI, type TUI, VStack } from "@earendil-works/pi-tui";

// Fullscreen Pi has a public setter but no getter. Yield to a later layout owner;
// regular terminals and hosts without a readable root keep the inline view.
export function mount(tui: TUI, panels: Component[], onChange: (visible: boolean) => void) {
  const host = tui as TUI & { layoutRoot?: Component };
  const previous = host.layoutRoot;
  if (!isViewportTUI(tui) || !previous) return;
  let shown = false;
  const visible = () => host.layoutRoot === root && tui.terminal.columns >= 100 && tui.terminal.rows >= 30;
  function sync() {
    const next = visible();
    if (next !== shown) {
      shown = next;
      queueMicrotask(() => onChange(visible()));
    }
    return next;
  }
  const root: HStack = new HStack([
    { component: previous, basis: 0, grow: 1, minSize: 68 },
    {
      component: new VStack(panels.map((component) => ({ component, basis: "auto", shrink: 0 }))),
      basis: 44,
      minSize: 28,
      shrink: 1,
      visible: sync,
    },
  ]);
  tui.setLayoutRoot(root);
  return {
    syncVisibility: sync,
    dispose() {
      if (host.layoutRoot === root) tui.setLayoutRoot(previous);
    },
  };
}
