import { z } from 'zod';

const today = () => new Date().toISOString().slice(0, 10);

/**
 * A recruitment as the form holds it: numbers are typed text, matching the server's rules so a mistake shows under its field before anything
 * is sent. `originalStartDate` is the recruitment's own start date when editing (null when creating): a newly chosen start date can never be
 * in the past, but a date already on the recruitment is left alone until someone actually picks a different one. The application deadline is
 * the Open Job's own closing date (`closingDate`, shown read-only): a newly chosen start date can never come after it.
 */
export const recruitmentSchema = (originalStartDate: string | null = null, closingDate: string | null = null) => z.object({
  title: z.string().trim().min(1, 'Enter a title').max(150, 'Use at most 150 characters'),
  description: z.string().max(5000, 'Use at most 5000 characters'),
  start_date: z.string(),
  status: z.string().min(1, 'Choose a status'),
  manager_ids: z.array(z.string()),
}).superRefine((value, context) => {
  if (value.start_date && value.start_date !== originalStartDate && value.start_date < today()) {
    context.addIssue({ code: 'custom', path: ['start_date'], message: `Choose a start date that is today or later; ${value.start_date} has already passed.` });
  } else if (value.start_date && value.start_date !== originalStartDate && closingDate && value.start_date > closingDate) {
    context.addIssue({ code: 'custom', path: ['start_date'], message: `The start date is after the job's closing date (${closingDate}). Choose a date on or before it, or move the job's closing date first.` });
  }
});

export interface RecruitmentValues {
  title: string; description: string; start_date: string; status: string; manager_ids: string[];
}

/** A pipeline stage as the form holds it. Its order is set by dragging it in the list, never typed. */
export const recruitmentStageSchema = z.object({
  name: z.string().trim().min(1, 'Enter the stage name').max(100, 'Use at most 100 characters'),
  stage_type: z.string().min(1, 'Choose a stage type'),
  manager_ids: z.array(z.string()),
});

export interface RecruitmentStageValues { name: string; stage_type: string; manager_ids: string[] }
