import { useMemo } from 'react';
import type { DataTableColumn } from '@/components/common/DataTable';
import { orderColumns } from '@/components/common/ColumnChooser';
import { usePreference } from '@/hooks/queries/auth/usePreference';

type Layout = { visible?: string[]; order: string[]; actions?: boolean };

const asLayout = (saved: unknown): Layout => {
  const layout = saved as Partial<Layout> | undefined;
  return layout && Array.isArray(layout.order) ? { visible: Array.isArray(layout.visible) ? layout.visible : undefined, order: layout.order, actions: typeof layout.actions === 'boolean' ? layout.actions : undefined } : { order: [] };
};

/**
 * Table columns the user can hide or reorder with the ColumnChooser, saved per user under `preferenceKey`.
 * `hiddenByDefault` stay out until chosen. Returns the visible columns and the ColumnChooser props
 * (`<ColumnChooser {...layout.chooser} locked={primaryColumn} />`).
 */
export function useColumnLayout<Row>(allColumns: DataTableColumn<Row>[], preferenceKey: string | undefined, hiddenByDefault: string[] = []) {
  const [saved, setSaved] = usePreference<Layout>(preferenceKey);
  const layout = asLayout(saved);
  // Updates build on the latest layout: a drag sends the new order and then the visible list, one after the other.
  const save = (change: (currentLayout: Layout) => Layout) => setSaved((prev) => change(asLayout(prev)));
  const ordered = useMemo(() => orderColumns(allColumns, layout.order), [allColumns, layout.order]);
  const visible = layout.visible ?? ordered.map((dataTableColumn) => dataTableColumn.key).filter((key) => !hiddenByDefault.includes(key));
  return {
    /** The person's own choice for the Actions column; undefined until they make one (then it is shown only when some row has an action). */
    actionsShown: layout.actions,
    setActionsShown: (shown: boolean) => save((currentLayout) => ({ ...currentLayout, actions: shown })),
    columns: ordered.filter((dataTableColumn) => visible.includes(dataTableColumn.key)),
    chooser: {
      columns: ordered, visible,
      onChange: (values: string[]) => save((currentLayout) => ({ ...currentLayout, visible: values })),
      onReorder: (order: string[]) => save((currentLayout) => ({ ...currentLayout, order })),
      onReset: () => save(() => ({ order: [] })),
    },
  };
}
