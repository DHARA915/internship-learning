import { z } from 'zod';

const isBlank = (value: string) => value.trim() === '';
const today = () => new Date().toISOString().slice(0, 10);

/**
 * An open job as the form holds it: numbers are typed text (they become numbers on save), matching the server's rules so a mistake shows
 * under its field before anything is sent. `originalClosingDate` is the job's own closing date when editing (null when creating): a newly
 * chosen date can never be in the past, but a date already on the job is left alone until someone actually picks a different one.
 */
export const openJobSchema = (originalClosingDate: string | null = null) => z.object({
  title: z.string().trim().min(1, 'Enter the job title').max(150, 'Use at most 150 characters'),
  department_id: z.string(),
  job_position_id: z.string(),
  vacancies: z.string(),
  employment_type: z.string().min(1, 'Choose the employment type'),
  status: z.string().min(1, 'Choose a status'),
  location: z.string().max(150, 'Use at most 150 characters'),
  experience_min: z.string(),
  experience_max: z.string(),
  salary_min: z.string(),
  salary_max: z.string(),
  description: z.string().max(20000, 'Use at most 20000 characters'),
  requirements: z.string().max(5000, 'Use at most 5000 characters'),
  closing_date: z.string(),
  /** Create only, local to the form: opens the job and publishes it to the careers page right after saving, instead of whatever Status says. */
  open_now: z.boolean(),
}).superRefine((value, context) => {
  const problem = (path: keyof OpenJobValues, message: string) => context.addIssue({ code: 'custom', path: [path], message });
  const vacancies = Number(value.vacancies);
  if (isBlank(value.vacancies) || !Number.isInteger(vacancies)) problem('vacancies', 'Enter how many vacancies (a whole number)');
  else if (vacancies < 1) problem('vacancies', 'Enter at least 1 vacancy');
  else if (vacancies > 999) problem('vacancies', 'Use at most 999 vacancies');
  const min = value.experience_min ? Number(value.experience_min) : null;
  const max = value.experience_max ? Number(value.experience_max) : null;
  if (isBlank(value.experience_min)) problem('experience_min', 'Enter the minimum years of experience (0 if none)');
  else if (!Number.isInteger(min) || min! < 0) problem('experience_min', 'Enter a whole number of years');
  if (min !== null && min > 60) problem('experience_min', 'Use at most 60 years');
  if (value.experience_max && (!Number.isInteger(max) || max! < 0)) problem('experience_max', 'Enter a whole number of years');
  else if (max !== null && max > 60) problem('experience_max', 'Use at most 60 years');
  if (min !== null && max !== null && max < min) problem('experience_max', 'The maximum cannot be below the minimum');
  const salaryMin = value.salary_min ? Number(value.salary_min) : null;
  const salaryMax = value.salary_max ? Number(value.salary_max) : null;
  if (value.salary_min && (!Number.isInteger(salaryMin) || salaryMin! < 0)) problem('salary_min', 'Enter a whole number');
  if (value.salary_max && (!Number.isInteger(salaryMax) || salaryMax! < 0)) problem('salary_max', 'Enter a whole number');
  if (salaryMin !== null && salaryMin > 100_000_000) problem('salary_min', 'Use at most 100,000,000');
  if (salaryMax !== null && salaryMax > 100_000_000) problem('salary_max', 'Use at most 100,000,000');
  if (salaryMin !== null && salaryMax !== null && salaryMax < salaryMin) problem('salary_max', 'The maximum cannot be below the minimum');
  if (isBlank(value.closing_date)) problem('closing_date', 'Enter the application closing date');
  else if (value.closing_date !== originalClosingDate && value.closing_date < today()) {
    problem('closing_date', `Choose a closing date that is today or later; ${value.closing_date} has already passed.`);
  }
});

export interface OpenJobValues {
  title: string; department_id: string; job_position_id: string; vacancies: string; employment_type: string; status: string;
  location: string; experience_min: string; experience_max: string; salary_min: string; salary_max: string;
  description: string; requirements: string; closing_date: string;
  open_now: boolean;
}
