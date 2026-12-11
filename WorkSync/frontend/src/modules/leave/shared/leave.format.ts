import { LIVE_TOPICS } from '@/constants/liveTopics';
import { queryKeys } from '@/hooks/queries/queryKeys';
import type { Option } from '@/components/common/form-field/fields/Types';

/** "20 days", "0.5 day": a count of days. */
/** What every leave screen follows live: any change to leave, balances or the rules reloads the leave queries. */
export const LEAVE_LIVE = { topic: LIVE_TOPICS.attendance, queryKey: queryKeys.leave.all } as const;

export const formatDays = (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`;

/** The years a holiday or period filter offers: last year to two years ahead. */
export const yearOptions = (today = new Date()): Option[] => [-1, 0, 1, 2].map((offset) => ({ label: String(today.getFullYear() + offset), value: String(today.getFullYear() + offset) }));

/** A form's per-field server errors (422) become the form's errors; anything else is shown as a toast by the caller. */
export const fieldErrors = (error: unknown): Record<string, string> => (error instanceof Error && 'errors' in error ? ((error as { errors: Record<string, string> }).errors ?? {}) : {});
