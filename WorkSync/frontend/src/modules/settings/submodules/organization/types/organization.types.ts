/** Settings → Organization lists (URL segment = API type). */
export type OrgType = 'companies' | 'departments' | 'job-positions' | 'job-roles';

export interface Company {
  id: number; name: string; is_hq: boolean;
  address: string | null; country: string | null; state: string | null; city: string | null; zip: string | null;
}
export interface Department { id: number; name: string; manager_id: number | null; manager_name: string | null }
export interface JobPosition { id: number; name: string; department_id: number; department_name: string }
export interface JobRole { id: number; name: string; job_position_id: number; job_position_name: string; department_name: string }

export interface OrgRowMap { companies: Company; departments: Department; 'job-positions': JobPosition; 'job-roles': JobRole }
export type OrgRow = OrgRowMap[OrgType];
export interface OrgListParams { search?: string; order: 'asc' | 'desc' }
/** Form values: every field as a string / boolean, as the form holds them. */
export type OrgFormValues = Record<string, string | boolean>;
