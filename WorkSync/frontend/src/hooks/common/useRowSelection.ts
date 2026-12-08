import { useState } from 'react';

/**
 * Table row selection (Horilla "Select (N)") by id, limited to the rows on screen. `selectable` limits it further
 * (e.g. only the rows the user may delete); `ids` are the selectable ids, `picked` the selected ones.
 */
export function useRowSelection<Row extends { id: number }>(rows: Row[], selectable?: (row: Row) => boolean) {
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const ids = (selectable ? rows.filter(selectable) : rows).map((row) => row.id);
  const picked = ids.filter((id) => selected.has(id));
  return {
    selected, ids, picked,
    pickedRows: rows.filter((row) => picked.includes(row.id)),
    toggle: (id: number) => {
      if (ids.includes(id)) setSelected((previousSelected) => { const updated = new Set(previousSelected); if (updated.has(id)) updated.delete(id); else updated.add(id); return updated; });
    },
    toggleAll: () => setSelected(picked.length === ids.length ? new Set() : new Set(ids)),
    clear: () => setSelected(new Set()),
  };
}
