export type EmploymentType = 'full_time' | 'part_time' | 'contract' | 'intern';

/** One opening shown on the public careers page: open + published only. */
export interface CareerOpening {
  id: number;
  title: string;
  description: string | null;
  open_job_title: string;
  department_id: number | null;
  department_name: string | null;
  job_position_id: number | null;
  job_position_name: string | null;
  vacancies: number;
  employment_type: EmploymentType;
  location: string | null;
  experience_min: number | null;
  experience_max: number | null;
  salary_min: number | null;
  salary_max: number | null;
  requirements: string | null;
  closing_date: string | null;
  /** When the recruitment opened — shown on the careers page as "Posted X ago". */
  created_at: string;
}

export interface CareerOpeningPage { data: CareerOpening[]; total: number; page: number; per_page: number }

export interface CareerOpeningParams {
  search?: string; page: number; per_page: number;
  employment_type?: EmploymentType; location?: string; experience?: string; min_salary?: string;
}

/** The public application form: the candidate's own details, minus anything only HR chooses (source, referred by, the recruitment itself). */
export interface CareerApplicationInput {
  name: string; email: string; phone: string; cover_note: string | null; gender: string; dob: string;
  portfolio_url: string | null; address: string; city: string; state: string; country: string; zip: string; referral_name: string | null;
}
