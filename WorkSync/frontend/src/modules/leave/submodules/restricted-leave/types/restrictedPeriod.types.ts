export interface RestrictedPeriod {
  id: number; title: string; start_date: string; end_date: string; description: string | null; department_ids: number[]; job_position_ids: number[];
  allowed_leave_type_ids: number[]; department_names: string[]; job_position_names: string[]; allowed_leave_type_names: string[];
}
export interface RestrictedPeriodBody {
  title: string; start_date: string; end_date: string; description: string | null; department_ids: number[]; job_position_ids: number[]; allowed_leave_type_ids: number[];
}
