/** A widget a user can show, hide and reorder. */
export interface DashboardWidget { key: string; label: string }
/** What a user chose: the order of the widgets and the ones hidden. */
export interface DashboardLayout { order: string[]; hidden: string[] }

/** Puts `widgets` in the saved order (new ones go last) and drops the hidden ones. */
export function applyLayout<T extends { key: string }>(widgets: T[], layout: DashboardLayout | undefined): { ordered: T[]; visible: T[] } {
  const rank = new Map((layout?.order ?? []).map((key, index) => [key, index]));
  const ordered = [...widgets].sort((firstItem, secondItem) => (rank.get(firstItem.key) ?? 999 + widgets.indexOf(firstItem)) - (rank.get(secondItem.key) ?? 999 + widgets.indexOf(secondItem)));
  return { ordered, visible: ordered.filter((currentOrdered) => !layout?.hidden.includes(currentOrdered.key)) };
}


/**
 * Which of the `wide` widgets take a whole row in a two-column grid. A wide widget does so only when it starts a row; after an odd
 * number of cards it sits in the open cell instead, so the order the user chose is the order shown (no gaps, nothing jumps ahead).
 */
export function wideRowKeys<T extends { key: string }>(visible: T[], wide: ReadonlySet<string>): Set<string> {
  const fullRow = new Set<string>();
  let column = 0;
  for (const { key } of visible) {
    if (wide.has(key) && column === 0) fullRow.add(key);
    else column = (column + 1) % 2;
  }
  return fullRow;
}
