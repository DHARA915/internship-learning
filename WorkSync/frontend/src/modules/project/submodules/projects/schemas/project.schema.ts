import { z } from 'zod';

const today = () => new Date().toISOString().slice(0, 10);

/**
 * A project as the form holds it: numbers and ids are typed text, matching the server's rules so a mistake shows under its field before
 * anything is sent. The manager is never part of the form: whoever creates a project becomes its one manager, fixed forever.
 * `previous` is the project's own dates when editing (omit it on create): a date left unchanged is never blocked just because it has
 * since lapsed into the past, only a newly entered or newly changed one is checked.
 */
export const projectSchema = (previous?: { start_date?: string | null; end_date?: string | null }) => z.object({
  title: z.string().trim().min(1, 'Enter a title').max(150, 'Use at most 150 characters'),
  description: z.string().max(5000, 'Use at most 5000 characters'),
  start_date: z.string(),
  end_date: z.string(),
  status: z.string().min(1, 'Choose a status'),
  member_ids: z.array(z.string()),
}).superRefine((value, context) => {
  if (value.start_date && value.end_date && value.end_date < value.start_date) {
    context.addIssue({ code: 'custom', path: ['end_date'], message: `The end date is before the start date (${value.start_date}). Choose a later date.` });
  }
  if (value.start_date && value.start_date !== (previous?.start_date ?? '') && value.start_date < today()) {
    context.addIssue({ code: 'custom', path: ['start_date'], message: `The start date (${value.start_date}) is in the past. Choose today or a later date.` });
  }
  if (value.end_date && value.end_date !== (previous?.end_date ?? '') && value.end_date < today()) {
    context.addIssue({ code: 'custom', path: ['end_date'], message: `The end date (${value.end_date}) is in the past. Choose today or a later date.` });
  }
});

export interface ProjectValues {
  title: string; description: string; start_date: string; end_date: string; status: string; member_ids: string[];
}
