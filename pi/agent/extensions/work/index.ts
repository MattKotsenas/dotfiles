import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default async function work(pi: ExtensionAPI) {
  // Pi aborts startup on a missing static dependency. Only tolerate the
  // tracker itself being absent, not an error in its code or dependencies.
  try {
    await import("@juicesharp/rpiv-todo/index.ts");
  } catch (error) {
    if (
      !(error instanceof Error) ||
      !/^Cannot find (?:module|package) ['"]@juicesharp\/rpiv-todo(?:\/index\.ts)?['"]/.test(error.message)
    )
      throw error;
    pi.on("session_start", (_, ctx) => {
      if (ctx.mode === "tui")
        ctx.ui.setWidget("work-missing", ["Work unavailable. Run npm ci in dotfiles/pi, then /reload."]);
    });
    pi.on("session_shutdown", (_, ctx) => {
      if (ctx.mode === "tui") ctx.ui.setWidget("work-missing", undefined);
    });
    return;
  }
  const { registerWork } = await import("./tracker.ts");
  registerWork(pi);
}
