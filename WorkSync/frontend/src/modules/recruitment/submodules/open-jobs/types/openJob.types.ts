export type EmploymentType = 'full_time' | 'part_time' | 'contract' | 'intern';
export type OpenJobStatus = 'draft' | 'open' | 'closed';

/** Recruitment → Open Jobs: a vacancy, before a recruitment (hiring drive) is opened for it. Published only while `status` is `open`. */
export interface OpenJob {
  id: number;
  title: string;
  code: string;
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
  description: string | null;
  requirements: string | null;
  closing_date: string | null;
  status: OpenJobStatus;
  is_published: boolean;
  published_at: string | null;
  created_at: string;
}

export interface OpenJobPage { data: OpenJob[]; total: number; page: number; per_page: number }

export interface OpenJobParams {
  search?: string; status?: OpenJobStatus; is_published?: 'true' | 'false'; department_id?: string; job_position_id?: string;
  employment_type?: EmploymentType; closing_from?: string; closing_to?: string; page: number; per_page: number;
}

export interface OpenJobBody {
  title: string; department_id: number | null; job_position_id: number | null; vacancies: number; employment_type: EmploymentType; status: OpenJobStatus;
  location: string | null; experience_min: number | null; experience_max: number | null; salary_min: number | null; salary_max: number | null;
  description: string | null; requirements: string | null; closing_date: string | null;
}
