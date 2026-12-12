import { z } from 'zod';

const isBlank = (value: string) => value.trim() === '';

/** A recruitment as the form holds it: numbers are typed text, matching the server's rules so a mistake shows under its field before anything is sent. */
export const recruitmentSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(150, 'Use at most 150 characters'),
  description: z.string().max(5000, 'Use at most 5000 characters'),
  vacancies: z.string(),
  start_date: z.string(),
  end_date: z.string(),
  status: z.string().min(1, 'Choose a status'),
  manager_ids: z.array(z.string()),
}).superRefine((value, context) => {
  const vacancies = Number(value.vacancies);
  if (isBlank(value.vacancies) || !Number.isInteger(vacancies)) context.addIssue({ code: 'custom', path: ['vacancies'], message: 'Enter how many vacancies (a whole number)' });
  else if (vacancies < 1) context.addIssue({ code: 'custom', path: ['vacancies'], message: 'Enter at least 1 vacancy' });
  else if (vacancies > 999) context.addIssue({ code: 'custom', path: ['vacancies'], message: 'Use at most 999 vacancies' });
  if (value.start_date && value.end_date && value.end_date < value.start_date) context.addIssue({ code: 'custom', path: ['end_date'], message: 'The end date cannot be before the start date' });
});

export interface RecruitmentValues {
  title: string; description: string; vacancies: string; start_date: string; end_date: string; status: string; manager_ids: string[];
}

/** A pipeline stage as the form holds it. */
export const recruitmentStageSchema = z.object({
  name: z.string().trim().min(1, 'Enter the stage name').max(100, 'Use at most 100 characters'),
  stage_type: z.string().min(1, 'Choose a stage type'),
  sequence: z.string(),
  manager_ids: z.array(z.string()),
}).superRefine((value, context) => {
  if (value.sequence && (!Number.isInteger(Number(value.sequence)) || Number(value.sequence) < 1)) {
    context.addIssue({ code: 'custom', path: ['sequence'], message: 'Enter a whole number, 1 or more' });
  }
});

export interface RecruitmentStageValues { name: string; stage_type: string; sequence: string; manager_ids: string[] }
