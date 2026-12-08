/** A widget a user can show, hide and reorder. */
export interface DashboardWidget { key: string; label: string }
/** What a user chose: the order of the widgets and the ones hidden. */
export interface DashboardLayout { order: string[]; hidden: string[] }

/** Puts `widgets` in the saved order (new ones go last) and drops the hidden ones. */
export function applyLayout<T extends { key: string }>(widgets: T[], layout: DashboardLayout | undefined): { ordered: T[]; visible: T[] } {
  const rank = new Map((layout?.order ?? []).map((k, i) => [k, i]));
  const ordered = [...widgets].sort((a, b) => (rank.get(a.key) ?? 999 + widgets.indexOf(a)) - (rank.get(b.key) ?? 999 + widgets.indexOf(b)));
  return { ordered, visible: ordered.filter((w) => !layout?.hidden.includes(w.key)) };
}

