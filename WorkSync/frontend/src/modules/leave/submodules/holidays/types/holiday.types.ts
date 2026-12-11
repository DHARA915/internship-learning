export interface Holiday {
  id: number; name: string; start_date: string; end_date: string; is_recurring: boolean; is_for_all: boolean; company_id: number | null;
  company_name: string | null; description: string | null; days: number; audience_count: number;
}
export interface HolidayDetail extends Holiday { department_ids: number[]; job_position_ids: number[]; employee_ids: number[] }
export interface HolidayBody {
  name: string; start_date: string; end_date: string; is_recurring: boolean; is_for_all: boolean; company_id: number | null; description: string | null;
  department_ids: number[]; job_position_ids: number[]; employee_ids: number[];
}
/** The list filters Holidays and Restricted Leave share: a name search and a year. */
export interface YearParams { search?: string; year?: string }
