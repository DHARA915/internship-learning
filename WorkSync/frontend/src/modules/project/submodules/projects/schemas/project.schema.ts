import { z } from 'zod';

/** A project as the form holds it: numbers and ids are typed text, matching the server's rules so a mistake shows under its field before anything is sent. */
export const projectSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(150, 'Use at most 150 characters'),
  description: z.string().max(5000, 'Use at most 5000 characters'),
  start_date: z.string(),
  end_date: z.string(),
  status: z.string().min(1, 'Choose a status'),
  manager_ids: z.array(z.string()),
  member_ids: z.array(z.string()),
}).superRefine((value, context) => {
  if (value.start_date && value.end_date && value.end_date < value.start_date) {
    context.addIssue({ code: 'custom', path: ['end_date'], message: `The end date is before the start date (${value.start_date}). Choose a later date.` });
  }
  if (value.manager_ids.some((id) => value.member_ids.includes(id))) {
    context.addIssue({ code: 'custom', path: ['member_ids'], message: 'A person is either a manager or a member, not both.' });
  }
});

export interface ProjectValues {
  title: string; description: string; start_date: string; end_date: string; status: string; manager_ids: string[]; member_ids: string[];
}
