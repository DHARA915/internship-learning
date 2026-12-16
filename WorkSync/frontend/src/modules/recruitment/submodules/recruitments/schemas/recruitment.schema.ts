import { z } from 'zod';

const today = () => new Date().toISOString().slice(0, 10);

const stageDraftSchema = z.object({
  uid: z.number(), id: z.number().optional(), name: z.string().min(1), stage_type: z.string().min(1), manager_ids: z.array(z.number()),
});

/**
 * A recruitment as the form holds it: numbers are typed text, matching the server's rules so a mistake shows under its field before anything
 * is sent. `originalStartDate` is the recruitment's own start date when editing (null when creating): a newly chosen start date can never be
 * in the past, but a date already on the recruitment is left alone until someone actually picks a different one. The application deadline is
 * the Open Job's own closing date (`closingDate`, shown read-only): a newly chosen start date can never come after it.
 */
export const recruitmentSchema = (originalStartDate: string | null = null, closingDate: string | null = null, jobRequired = false) => z.object({
  open_job_id: z.string(),
  title: z.string().trim().min(1, 'Enter a title').max(150, 'Use at most 150 characters'),
  description: z.string().max(5000, 'Use at most 5000 characters'),
  start_date: z.string(),
  manager_ids: z.array(z.string()),
  stages: z.array(stageDraftSchema).min(1, 'Add at least one stage'),
}).superRefine((value, context) => {
  if (jobRequired && !value.open_job_id) context.addIssue({ code: 'custom', path: ['open_job_id'], message: 'Choose the open job to open a recruitment for' });
  if (value.stages.length && !value.stages.some((stage) => stage.stage_type === 'initial')) {
    context.addIssue({ code: 'custom', path: ['stages'], message: 'Add an Initial stage: every new candidate starts in it.' });
  }
  if (value.start_date && value.start_date !== originalStartDate && value.start_date < today()) {
    context.addIssue({ code: 'custom', path: ['start_date'], message: `Choose a start date that is today or later; ${value.start_date} has already passed.` });
  } else if (value.start_date && value.start_date !== originalStartDate && closingDate && value.start_date > closingDate) {
    context.addIssue({ code: 'custom', path: ['start_date'], message: `The start date is after the job's closing date (${closingDate}). Choose a date on or before it, or move the job's closing date first.` });
  }
});

/** A stage written in the form. `uid` identifies the row while it is edited; `id` is the saved stage's id (absent for a new one). Its place in the list is its order. */
export interface StageDraftValues { uid: number; id?: number; name: string; stage_type: string; manager_ids: number[] }

export interface RecruitmentValues {
  open_job_id: string; title: string; description: string; start_date: string; manager_ids: string[]; stages: StageDraftValues[];
}

/** A pipeline stage as the form holds it. Its order is set by dragging it in the list, never typed. */
export const recruitmentStageSchema = z.object({
  name: z.string().trim().min(1, 'Enter the stage name').max(100, 'Use at most 100 characters'),
  stage_type: z.string().min(1, 'Choose a stage type'),
  manager_ids: z.array(z.string()),
});

export interface RecruitmentStageValues { name: string; stage_type: string; manager_ids: string[] }
