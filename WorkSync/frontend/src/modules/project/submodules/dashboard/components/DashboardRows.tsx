import { formatDate } from '@/utils/date';
import type { OverdueTask, UpcomingMilestone } from '../types/dashboard.types';

/** Rows of the "Upcoming Milestones" card. */
export function UpcomingMilestonesList({ items }: { items: UpcomingMilestone[] }) {
  return (
    <ul className="divide-y divide-border px-5 pb-3 text-sm">
      {items.map((item) => (
        <li key={item.id} className="flex items-center justify-between gap-3 py-2">
          <span className="min-w-0">
            <span className="block truncate font-medium">{item.title}</span>
            <span className="block truncate text-xs text-text-soft">{item.project_title}</span>
          </span>
          <span className="shrink-0 text-xs text-text-soft">{formatDate(item.due_date)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Rows of the "Overdue Tasks" card. */
export function OverdueTasksList({ items }: { items: OverdueTask[] }) {
  return (
    <ul className="divide-y divide-border px-5 pb-3 text-sm">
      {items.map((item) => (
        <li key={item.id} className="flex items-center justify-between gap-3 py-2">
          <span className="min-w-0">
            <span className="block truncate font-medium">{item.title}</span>
            <span className="block truncate text-xs text-text-soft">{item.project_title}</span>
          </span>
          <span className="shrink-0 text-xs text-danger">{formatDate(item.due_date)}</span>
        </li>
      ))}
    </ul>
  );
}
