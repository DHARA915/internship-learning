import type { QuickFilter } from '@/components/common/QuickFilters';

/** The status chips above a request list (`QuickFilters`): one chip per status, in the list's own order, with the status's dot colour. */
export const statusQuickFilters = <Status extends string>(order: readonly Status[], styles: Record<Status, { label: string; dot: string }>): QuickFilter[] =>
  order.map((status) => ({ key: 'status', value: status, label: styles[status].label, dot: styles[status].dot }));
