import { formatDate } from '@/utils/date';
import { CONDITION_LABEL } from '../../request-allocation/constants/requestAllocation.status';
import type { DashboardHeld, DashboardReturned } from '../types/dashboard.types';

/** Rows of the "Assets held now" card: who (for a team), which asset and unit, since when. `showName` is off for my own assets. */
export function HeldList({ items, showName }: { items: DashboardHeld[]; showName: boolean }) {
  return (
    <ul className="divide-y divide-border px-5 pb-3 text-sm">
      {items.map((item) => (
        <li key={`${item.badge_id}-${item.serial_no}`} className="flex items-center justify-between gap-3 py-2">
          <span className="min-w-0">
            <span className="block truncate font-medium">{showName ? item.employee_name : item.asset_name}</span>
            <span className="block truncate text-xs text-text-soft">{showName ? `${item.asset_name} · ` : ''}{item.serial_no}</span>
          </span>
          <span className="shrink-0 text-xs text-text-soft">{formatDate(item.assigned_at)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Rows of the "Recent returns" card. */
export function ReturnedList({ items, showName }: { items: DashboardReturned[]; showName: boolean }) {
  return (
    <ul className="divide-y divide-border px-5 pb-3 text-sm">
      {items.map((item) => (
        <li key={`${item.badge_id}-${item.serial_no}-${item.return_date}`} className="flex items-center justify-between gap-3 py-2">
          <span className="min-w-0">
            <span className="block truncate font-medium">{showName ? item.employee_name : item.asset_name}</span>
            <span className="block truncate text-xs text-text-soft">{showName ? `${item.asset_name} · ` : ''}{item.serial_no} · {CONDITION_LABEL[item.return_condition]}</span>
          </span>
          <span className="shrink-0 text-xs text-text-soft">{formatDate(item.return_date)}</span>
        </li>
      ))}
    </ul>
  );
}
