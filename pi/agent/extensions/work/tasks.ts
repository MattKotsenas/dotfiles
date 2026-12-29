import type { Task } from "@juicesharp/rpiv-todo/tool/types.ts";

export type { Task };
// Preserve the end of the sidebar for cost, context and model, even with many long outcomes.
export function workRows(tasks: readonly Task[], lines: (task: Task) => string[], height: number) {
  const state = workState(tasks);
  const rows = new Map<Task, string[]>();
  let remaining = Math.min(16, Math.max(0, height - 15));
  function fit(t: Task, limit: number) {
    if (remaining <= 0) return;
    const parts = lines(t);
    const count = Math.min(remaining, limit, parts.length);
    const visible = parts.slice(0, count);
    if (count < parts.length) visible[count - 1] += "…";
    remaining -= count;
    rows.set(t, visible);
  }
  for (const t of state.goals.slice(0, 3)) fit(t, 2);
  for (const t of state.priority) {
    if (remaining <= 0 || rows.size >= 11) break;
    fit(t, 3);
  }
  return { ...state, rows };
}

export const outcome = (t: Task) => t.metadata?.outcome === true;
export const done = (t: Task) => t.status === "completed";
export const active = (t: Task) => t.status === "in_progress";
export const dropped = (t: Task) => t.status === "deleted";

export const colors = {
  "∑": "text",
  "■": "success",
  "×": "dim",
  "◆": "mdHeading",
  "◧": "accent",
  "⧗": "muted",
  "□": "text",
} as const;

export function workState(tasks: readonly Task[]) {
  const goals = tasks.filter(outcome);
  const work = tasks.filter((t) => !outcome(t));
  const blocked = (t: Task) => t.blockedBy?.some((id) => tasks.some((p) => p.id === id && !done(p) && !dropped(p)));
  const mark = (t: Task) =>
    done(t) ? "■" : dropped(t) ? "×" : outcome(t) ? "◆" : active(t) ? "◧" : blocked(t) ? "⧗" : "□";
  function rollup(fg: (role: (typeof colors)[keyof typeof colors], text: string) => string) {
    if (!work.length) return "";
    const count = (symbol: keyof typeof colors, n: number) => fg(colors[symbol], `${symbol} ${n}`);
    return [
      count("∑", work.length),
      count("■", work.filter(done).length),
      count("×", work.filter(dropped).length),
      count("◧", work.filter(active).length),
    ].join("  ");
  }
  // Choose interesting rows first, then draw in task order so status changes don't sort the list.
  const priority = new Set([
    ...work.filter(active),
    ...work.filter((t) => t.activeForm),
    ...work.filter(done).reverse().slice(0, 2),
    ...work.filter((t) => mark(t) === "□"),
    ...work,
  ]);
  return { goals, work, mark, rollup, priority };
}
