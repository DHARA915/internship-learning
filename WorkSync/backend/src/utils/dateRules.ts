import { today } from './date.js';

/**
 * A date someone is choosing now (a due date, a start or end date) must be today or later. A value that already existed and is not
 * being changed is left alone, so editing an already-overdue record's other fields is never blocked by its own past date — only a
 * newly entered or newly changed date is checked. Pass no `previous` on create, since there is nothing yet to compare against.
 */
export function pastDateProblem(label: string, value: string | null | undefined, previous?: string | null): string | undefined {
  if (!value || value === previous) return undefined;
  return value < today() ? `The ${label} (${value}) is in the past. Choose today or a later date.` : undefined;
}
