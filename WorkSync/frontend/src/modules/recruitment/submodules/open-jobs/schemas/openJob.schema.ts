import { z } from 'zod';

const isBlank = (value: string) => value.trim() === '';

/** An open job as the form holds it: numbers are typed text (they become numbers on save), matching the server's rules so a mistake shows under its field before anything is sent. */
export const openJobSchema = z.object({
  title: z.string().trim().min(1, 'Enter the job title').max(150, 'Use at most 150 characters'),
  department_id: z.string(),
  job_position_id: z.string(),
  vacancies: z.string(),
  employment_type: z.string().min(1, 'Choose the employment type'),
  status: z.string().min(1, 'Choose a status'),
  location: z.string().max(150, 'Use at most 150 characters'),
  experience_min: z.string(),
  experience_max: z.string(),
  description: z.string().max(5000, 'Use at most 5000 characters'),
  requirements: z.string().max(5000, 'Use at most 5000 characters'),
  closing_date: z.string(),
}).superRefine((value, context) => {
  const problem = (path: keyof OpenJobValues, message: string) => context.addIssue({ code: 'custom', path: [path], message });
  const vacancies = Number(value.vacancies);
  if (isBlank(value.vacancies) || !Number.isInteger(vacancies)) problem('vacancies', 'Enter how many vacancies (a whole number)');
  else if (vacancies < 1) problem('vacancies', 'Enter at least 1 vacancy');
  else if (vacancies > 999) problem('vacancies', 'Use at most 999 vacancies');
  const min = value.experience_min ? Number(value.experience_min) : null;
  const max = value.experience_max ? Number(value.experience_max) : null;
  if (value.experience_min && (!Number.isInteger(min) || min! < 0)) problem('experience_min', 'Enter a whole number of years');
  if (value.experience_max && (!Number.isInteger(max) || max! < 0)) problem('experience_max', 'Enter a whole number of years');
  if (min !== null && max !== null && max < min) problem('experience_max', 'The maximum cannot be below the minimum');
});

export interface OpenJobValues {
  title: string; department_id: string; job_position_id: string; vacancies: string; employment_type: string; status: string;
  location: string; experience_min: string; experience_max: string; description: string; requirements: string; closing_date: string;
}
