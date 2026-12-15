import { formatDate, formatDateTime } from '@/utils/date';
import { INTERVIEW_MODE_OPTIONS } from '../../interviews/constants/interview.status';
import type { RecentHire, UpcomingInterview } from '../types/dashboard.types';

const MODE_LABEL = Object.fromEntries(INTERVIEW_MODE_OPTIONS.map((option) => [option.value, option.label])) as Record<string, string>;

/** Rows of the "Upcoming Interviews" card. */
export function UpcomingInterviewsList({ items }: { items: UpcomingInterview[] }) {
  return (
    <ul className="divide-y divide-border px-5 pb-3 text-sm">
      {items.map((item) => (
        <li key={item.id} className="flex items-center justify-between gap-3 py-2">
          <span className="min-w-0">
            <span className="block truncate font-medium">{item.candidate_name}</span>
            <span className="block truncate text-xs text-text-soft">{item.recruitment_title} · {MODE_LABEL[item.mode] ?? item.mode}</span>
          </span>
          <span className="shrink-0 text-xs text-text-soft">{formatDateTime(item.scheduled_at)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Rows of the "Recently Hired" card. */
export function RecentHiresList({ items }: { items: RecentHire[] }) {
  return (
    <ul className="divide-y divide-border px-5 pb-3 text-sm">
      {items.map((item) => (
        <li key={item.id} className="flex items-center justify-between gap-3 py-2">
          <span className="min-w-0">
            <span className="block truncate font-medium">{item.name}</span>
            <span className="block truncate text-xs text-text-soft">{item.recruitment_title}</span>
          </span>
          <span className="shrink-0 text-xs text-text-soft">{formatDate(item.hired_at)}</span>
        </li>
      ))}
    </ul>
  );
}
