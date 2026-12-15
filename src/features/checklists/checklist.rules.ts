/**
 * Pure checklist rules (DB-200). No database, so they are unit tested
 * directly (checklist.rules.test.ts).
 */

/** "3 of 5 done" as numbers. */
export function progress(items: readonly { done: boolean }[]): { done: number; total: number } {
  return { done: items.filter((i) => i.done).length, total: items.length };
}

/**
 * True when `ids` is exactly the current items in some order: each one once,
 * none missing, none extra. A reorder from a stale screen fails this check
 * instead of losing or duplicating items.
 */
export function isSameSet(current: readonly string[], ids: readonly string[]): boolean {
  if (current.length !== ids.length) return false;
  const want = new Set(current);
  const seen = new Set<string>();
  for (const id of ids) {
    if (!want.has(id) || seen.has(id)) return false;
    seen.add(id);
  }
  return true;
}

/**
 * Where a new item goes and how the others shift. Items at or after the
 * slot move down by one. Without a slot, the item goes at the end.
 */
export function insertAt(count: number, position?: number): number {
  return position === undefined ? count : Math.min(Math.max(position, 0), count);
}

/** Moves the item at `from` to `to` and returns the new order of ids. */
export function move<T>(list: readonly T[], from: number, to: number): T[] {
  if (from < 0 || from >= list.length || to < 0 || to >= list.length) return [...list];
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}
